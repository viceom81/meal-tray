// 학기말 정리 도우미 — 화면 (WPF). 모양은 Ui.xaml, 움직임은 여기 있어요.
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using System.Windows.Shell;

namespace PcClean
{
    public static class Program
    {
        [STAThread]
        public static void Main()
        {
            Application app = new Application();
            Log.Write("시작 · 버전 " + Build.Version);
            // 생각지 못한 오류가 나도 꺼지지 않고, 까닭을 화면과 기록에 남겨요.
            app.DispatcherUnhandledException += delegate(object o, System.Windows.Threading.DispatcherUnhandledExceptionEventArgs e)
            {
                Log.Write("오류(화면): " + e.Exception);
                e.Handled = true;
                MainWindow w = app.MainWindow as MainWindow;
                if (w != null) w.ShowError(e.Exception);
            };
            AppDomain.CurrentDomain.UnhandledException += delegate(object o, UnhandledExceptionEventArgs e) { Log.Write("오류(멈춤): " + e.ExceptionObject); };
            app.Run(new MainWindow());
            Log.Write(Log.End);
        }
    }

    public class Bindable : INotifyPropertyChanged
    {
        public event PropertyChangedEventHandler PropertyChanged;
        protected void Raise(string name) { if (PropertyChanged != null) PropertyChanged(this, new PropertyChangedEventArgs(name)); }
    }

    public class OutsideRow
    {
        public string Name { get; set; }
        public string HowTo { get; set; }
        public string Glyph { get; set; }
        public Thickness Sep { get; set; }
        public Visibility SignOut { get; set; }
        public string Kind { get; set; }
    }

    public class PickRow : Bindable
    {
        public Target T;
        public Action Changed;
        public string Title { get; set; }
        public string Note { get; set; }
        public string SizeText { get; set; }
        public bool CanPick { get; set; }
        public bool CanRun { get; set; }
        public Brush NoteBrush { get; set; }
        public Thickness Sep { get; set; }
        bool on;
        public bool On
        {
            get { return on; }
            set { on = value && CanPick; Raise("On"); if (Changed != null) Changed(); }
        }
    }

    public class PickGroup
    {
        public string Name { get; set; }
        public bool CanRun { get; set; }
        public List<PickRow> Rows { get; set; }
    }

    public class BoxRow : Bindable
    {
        public string Title { get; set; }
        string info;
        public string Info { get { return info; } set { info = value; Raise("Info"); } }
        public string Inside { get; set; }
        public string Where { get; set; }
    }

    public class AppRow
    {
        public string Name { get; set; }
        public string Info { get; set; }
        public string Tag { get; set; }
        public Brush TagBack { get; set; }
        public Brush TagFore { get; set; }
        public Brush NameFore { get; set; }
        public Thickness Sep { get; set; }
        public Visibility CanRemove { get; set; }
        public InstalledApp App;
    }

    public class TodoRow : Bindable
    {
        public Action Changed;
        public string Title { get; set; }
        public string Note { get; set; }
        public Thickness Sep { get; set; }
        bool on;
        public bool On
        {
            get { return on; }
            set { on = value; Raise("On"); if (Changed != null) Changed(); }
        }
    }

    public class MainWindow : Window
    {
        Env env;
        Vault vault;
        bool practice;
        readonly List<string> custom = new List<string>();
        List<Attached> attached = new List<Attached>();
        List<Attached> fake;
        List<PickRow> rows = new List<PickRow>();
        List<TodoRow> todos = new List<TodoRow>();
        int page, scans;
        bool scanAgain;
        bool switching;
        Action sheetOk;
        string sheetMustType;
        readonly bool motion = SystemParameters.ClientAreaAnimation;
        readonly Grid root;
        readonly FrameworkElement[] pages;
        readonly RadioButton[] steps;
        readonly BackgroundWorker scanner = new BackgroundWorker(), worker = new BackgroundWorker();
        readonly IEasingFunction ease = new CubicEase { EasingMode = EasingMode.EaseOut };

        static Brush B(string hex) { Brush b = (Brush)new BrushConverter().ConvertFromString(hex); b.Freeze(); return b; }
        static readonly Brush Soft = B("#6E6E73"), Ink = B("#1D1D1F"), Warn = B("#C93400"), Faint = B("#8E8E93");
        static readonly Thickness Line = new Thickness(0, 1, 0, 0), NoLine = new Thickness(0);

        T El<T>(string name) where T : class
        {
            T e = root.FindName(name) as T;
            if (e == null) throw new InvalidOperationException("화면에서 찾지 못했어요: " + name);
            return e;
        }

        string[] lastCrash = Log.LastCrash();

        public void ShowError(Exception x)
        {
            try
            {
                El<Grid>("BusyLayer").Visibility = Visibility.Collapsed;
                Tell("생각지 못한 오류가 났어요", "프로그램은 꺼지지 않았어요. 옮겨진 파일은 「모아 둔 폴더」에 그대로 있어요.\n\n" + x.GetType().Name + ": " + x.Message + "\n\n기록 파일: " + Log.File_);
            }
            catch (InvalidOperationException) { }
        }

        public MainWindow()
        {
            Title = "학기말 정리 도우미";
            Width = 1080; Height = 740; MinWidth = 940; MinHeight = 620;
            WindowStartupLocation = WindowStartupLocation.CenterScreen;
            Background = B("#F5F5F7");
            using (Stream ico = Assembly.GetExecutingAssembly().GetManifestResourceStream("app.ico"))
                if (ico != null) Icon = BitmapFrame.Create(ico, BitmapCreateOptions.None, BitmapCacheOption.OnLoad);
            WindowChrome chrome = new WindowChrome();
            chrome.CaptionHeight = 40; chrome.GlassFrameThickness = new Thickness(1); chrome.CornerRadius = new CornerRadius(0);
            chrome.ResizeBorderThickness = new Thickness(6); chrome.UseAeroCaptionButtons = false;
            WindowChrome.SetWindowChrome(this, chrome);

            string xaml;
            using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("Ui.xaml"))
            using (StreamReader r = new StreamReader(s, Encoding.UTF8)) xaml = r.ReadToEnd();
            // 움직임을 줄이도록 설정한 컴퓨터에서는 움직이지 않고 바로 바뀌어요.
            if (!motion) xaml = xaml.Replace("Duration=\"0:0:0.18\"", "Duration=\"0:0:0\"");
            root = (Grid)XamlReader.Parse(xaml);
            Content = root;
            StateChanged += delegate { root.Margin = WindowState == WindowState.Maximized ? new Thickness(7) : new Thickness(0); };

            pages = new[] { "P0", "P1", "P2", "P3", "P4", "P5" }.Select(delegate(string n) { return El<FrameworkElement>(n); }).ToArray();
            steps = new[] { "S1", "S2", "S3", "S4", "S5" }.Select(delegate(string n) { return El<RadioButton>(n); }).ToArray();
            for (int i = 0; i < steps.Length; i++)
            {
                int n = i + 1;
                steps[i].Checked += delegate { if (!switching) Show(n); };
            }
            foreach (string n in new[] { "MinBtn", "CloseBtn" }) WindowChrome.SetIsHitTestVisibleInChrome(El<Button>(n), true);
            El<Button>("MinBtn").Click += delegate { WindowState = WindowState.Minimized; };
            El<Button>("CloseBtn").Click += delegate { Close(); };
            KeyboardNavigation.SetTabNavigation(El<Grid>("Sheet"), KeyboardNavigationMode.Cycle);

            El<TextBlock>("VersionText").Text = "버전 " + Build.Version;
            El<TextBlock>("RealTitle").Text = Build.AllowRealClean ? "내 컴퓨터 정리하기" : "내 컴퓨터 살펴보기";
            El<TextBlock>("RealText").Text = Build.AllowRealClean
                ? "내 파일과 로그인을 찾아서 한 폴더로 모아요.\n지우지 않아요. 언제든 되돌릴 수 있어요."
                : "무엇이 있는지 찾아서 보여 주기만 해요.\n파일을 옮기지 않아요.";
            El<Button>("GoPractice").Click += delegate { Choose(true); };
            El<Button>("GoReal").Click += delegate { Choose(false); };

            El<Button>("RecheckBtn").Click += delegate { Recheck(); Rescan(); };
            El<Button>("PracticeDetach").Click += delegate { if (fake != null) { fake.Clear(); Recheck(); } };
            El<Button>("DetailBtn").Click += delegate { Tell("이 컴퓨터가 이렇게 보여요", Report.Describe(env)); };
            foreach (string n in new[] { "C1", "C2", "C3" })
            {
                El<CheckBox>(n).Checked += delegate { ShowGate(); };
                El<CheckBox>(n).Unchecked += delegate { ShowGate(); };
            }
            El<Button>("PickRec").Click += delegate { CheckRecommended(true); };
            El<Button>("PickNone").Click += delegate { CheckRecommended(false); };
            El<Button>("AddFolderBtn").Click += delegate { AddFolder(); };
            El<Button>("RescanBtn").Click += delegate { Rescan(); };
            El<Button>("VaultBtn").Click += delegate { PickVault(); };
            El<Button>("ForceBtn").Click += delegate { ForceAll(); };
            El<Button>("VaultReset").Click += delegate { SetVault(null); };
            El<ItemsControl>("Groups").AddHandler(ButtonBase.ClickEvent, new RoutedEventHandler(RowClick));
            El<ItemsControl>("Boxes").AddHandler(ButtonBase.ClickEvent, new RoutedEventHandler(BoxClick));
            El<Button>("OpenApps").Click += delegate { Open("ms-settings:appsfeatures"); };
            El<Button>("AppsRefresh").Click += delegate { FillApps(); };
            El<Button>("AppsAll").Click += delegate { showKept = !showKept; FillApps(); };
            El<Button>("LogoutAll").Click += delegate { LogoutAll(); };
            El<ItemsControl>("AppList").AddHandler(ButtonBase.ClickEvent, new RoutedEventHandler(AppClick));
            El<ItemsControl>("OutsideList").AddHandler(ButtonBase.ClickEvent, new RoutedEventHandler(delegate(object o, RoutedEventArgs a)
            {
                Button b = a.OriginalSource as Button;
                OutsideRow row = b == null ? null : b.DataContext as OutsideRow;
                if (row == null || (b.Tag as string) != "signout") return;
                if (row.Kind == "onedrive") SignOutOneDrive(); else SignOutDrive();
            }));
            El<Button>("BackBtn").Click += delegate { if (page > 1) Show(page - 1); };
            El<Button>("NextBtn").Click += delegate { Next(); };
            El<Button>("SheetOk").Click += delegate { PressOk(); };
            El<Button>("SheetCancel").Click += delegate { HideSheet(); };
            El<TextBox>("SheetInput").TextChanged += delegate { El<Button>("SheetOk").IsEnabled = SheetInputOk(); };
            PreviewKeyDown += delegate(object o, KeyEventArgs a)
            {
                if (El<Grid>("Sheet").Visibility != Visibility.Visible) return;
                if (a.Key == Key.Escape) { HideSheet(); a.Handled = true; }
            };

            scanner.WorkerReportsProgress = true;
            scanner.DoWork += delegate(object o, DoWorkEventArgs a)
            {
                DateTime last = DateTime.MinValue;
                a.Result = Scanner.Scan(env, (string[])a.Argument, delegate(string where, int files)
                {
                    if ((DateTime.Now - last).TotalMilliseconds < 200) return;
                    last = DateTime.Now;
                    scanner.ReportProgress(files, where);
                });
            };
            scanner.ProgressChanged += delegate(object o, ProgressChangedEventArgs a)
            {
                if (!scanner.IsBusy) return;
                El<TextBlock>("ScanWhere").Text = (string)a.UserState;
                if (a.ProgressPercentage > 0) El<TextBlock>("ScanCount").Text = a.ProgressPercentage.ToString("#,0");
                int all = Scanner.Steps, at = Scanner.Step;
                El<TextBlock>("ScanTitle").Text = all == 0 ? "어디에 무엇이 있는지 살펴보는 중" : "크기를 세는 중";
                El<TextBlock>("ScanStep").Text = all == 0 ? "1단계" : "2단계 · " + Math.Min(at + 1, all) + " / " + all;
                double track = ((FrameworkElement)El<Border>("ScanBar").Parent).ActualWidth;
                double to = all == 0 ? track * 0.06 : track * (0.1 + 0.9 * at / Math.Max(1, all));
                El<Border>("ScanBar").BeginAnimation(WidthProperty, new DoubleAnimation(to, Ms(300)) { EasingFunction = ease });
            };
            scanner.RunWorkerCompleted += Scanned;
            worker.DoWork += delegate(object o, DoWorkEventArgs a) { a.Result = ((Func<object>)a.Argument)(); };
            Closing += delegate(object o, CancelEventArgs a)
            {
                if (worker.IsBusy) { a.Cancel = true; Tell("아직 일하고 있어요", "끝난 뒤에 닫아 주세요."); }
            };
            Closed += delegate { if (env != null && env.IsPractice) Fs.DeleteForever(env.PracticeRoot, new List<string>()); };
        }

        // ── 시작 ──
        public void Choose(bool practiceMode)
        {
            Env e = practiceMode
                ? PracticeKit.Create(System.IO.Path.Combine(System.IO.Path.GetTempPath(), "학기말정리_연습_" + DateTime.Now.ToString("HHmmssfff")))
                : Env.Real();
            if (!practiceMode && Outside.RunsFromOutside(e))
            {
                Tell("바탕화면에 복사해서 열어 주세요", "지금은 이 프로그램을 드라이브나 USB에서 바로 열었어요.\n드라이브를 떼는 순간 프로그램도 함께 사라져요.\n\n프로그램 파일을 바탕화면에 복사한 다음,\n바탕화면에 있는 것을 다시 열어 주세요.");
                return;
            }
            env = e; practice = practiceMode; vault = new Vault(env);
            // 떼지 않아도 모을 수 있어요. 드라이브·USB·원드라이브 안의 길은 하나하나 다시 보고 건너뛰어요.
            env.SkipGate = true;
            if (practice)
            {
                fake = new List<Attached>();
                fake.Add(new Attached("구글 드라이브가 켜져 있어요 (연습)", "「로그아웃하기」를 누르거나, 드라이브 설정(톱니바퀴) → 환경설정 → 계정 「연결 해제」, 그다음 「종료」해 주세요", "gdrive"));
                fake.Add(new Attached("E: 바깥 저장소가 이어져 있어요 (연습)", "USB·외장 디스크는 「안전하게 제거」한 뒤 뽑아 주세요"));
                env.FindAttached = delegate { return fake; };
            }
            El<Button>("PracticeDetach").Visibility = practice ? Visibility.Visible : Visibility.Collapsed;
            bool look = !practice && !Build.AllowRealClean;
            Border box = El<Border>("ModeBox");
            TextBlock mt = El<TextBlock>("ModeTitle"), mx = El<TextBlock>("ModeText");
            box.Background = practice ? B("#E4F6E9") : B("#E6F1FD");
            mt.Foreground = mx.Foreground = practice ? B("#1D7A36") : B("#0058B0");
            mt.Text = practice ? "연습 모드" : look ? "살펴보기" : "내 컴퓨터";
            mx.Text = practice ? "가짜 파일이에요.\n마음껏 눌러 보세요." : look ? "찾아서 보여 주기만 해요.\n옮기지 않아요." : "모으기만 해요. 지우지 않아요.\n언제든 되돌릴 수 있어요.";

            string[][] todo = {
                new[] { "모음 폴더를 옮기거나 지우기", "「모아 둔 폴더」에서 열어 보고, 가져갈 것은 옮긴 뒤 직접 지워요." },
                new[] { "컴퓨터를 넘긴다면 인증서도 챙기기", "인증서는 저절로 모으지 않아요. USB에 복사한 뒤 「골라서 모으기」에서 직접 켜요." },
                new[] { "윈도우에서 내 계정 연결 끊기", "설정 → 계정에서 내 이메일·학교 계정을 지워요." },
                new[] { "한글·오피스에서 로그아웃하기", "프로그램을 열고 오른쪽 위 내 이름을 눌러요." },
                new[] { "휴지통 비우기", "정리하기 전에 지운 파일이 아직 남아 있어요." },
                new[] { "C: 드라이브 바로 아래에 만든 폴더 확인하기", "있으면 「골라서 모으기」의 「다른 폴더 더하기」로 더해요." },
                new[] { "윈도우 비밀번호 정리하기", "학교 규칙대로 바꾸거나 없애요." },
                new[] { "다른 윈도우 사용자가 있는지 보기", "있으면 그 사용자로 들어가 한 번 더 해요." } };
            todos = todo.Select(delegate(string[] t) { TodoRow r = new TodoRow(); r.Title = t[0]; r.Note = t[1]; r.Sep = Line; r.Changed = ShowDone; return r; }).ToList();
            todos[0].Sep = NoLine;
            El<ItemsControl>("TodoList").ItemsSource = todos;

            scans = 0;
            Recheck(); ShowVault(); Rescan(); FillBoxes(); FillApps();
            Show(1);
            Log.Write(practice ? "연습 모드" : "내 컴퓨터");
            if (!practice && lastCrash != null)
            {
                int kept = vault.Sessions().Count;
                string win = Log.WindowsCrashNote(env.ExePath);
                if (win != null) Log.Write("윈도우 오류 기록: " + win);
                Tell("지난번에 도중에 꺼졌어요", "옮겨진 파일은 없어지지 않았어요." + (kept > 0 ? " 「모아 둔 폴더」에 " + kept + "개가 그대로 있고, 거기서 제자리로 되돌릴 수 있어요." : "")
                    + "\n남은 것은 다시 찾아서 이어서 모으면 돼요.\n\n마지막 기록\n" + string.Join("\n", lastCrash)
                    + "\n\n" + (win != null ? "윈도우 오류 기록\n" + win
                        : "윈도우 오류 기록에는 없어요. 프로그램 오류가 아니라 바깥에서 꺼졌을 수 있어요(보안 프로그램 알림이 떴는지 봐 주세요)."));
                lastCrash = null;
            }
        }

        void Show(int n)
        {
            switching = true;
            page = n;
            for (int i = 0; i < pages.Length; i++) pages[i].Visibility = i == n ? Visibility.Visible : Visibility.Collapsed;
            El<Border>("Side").Visibility = El<Border>("Bar").Visibility = n == 0 ? Visibility.Collapsed : Visibility.Visible;
            if (n > 0) steps[n - 1].IsChecked = true;
            switching = false;
            if (n == 3) FillBoxes();
            ScrollViewer sv = pages[n] as ScrollViewer;
            if (sv != null) sv.ScrollToTop();
            FadeIn(pages[n], 10);
            UpdateBar();
        }

        Duration Ms(int ms) { return new Duration(TimeSpan.FromMilliseconds(motion ? ms : 0)); }

        void FadeIn(FrameworkElement e, double from)
        {
            if (!motion) { e.Opacity = 1; return; }
            TranslateTransform t = new TranslateTransform(0, from);
            e.RenderTransform = t;
            e.BeginAnimation(OpacityProperty, new DoubleAnimation(0, 1, Ms(240)) { EasingFunction = ease });
            t.BeginAnimation(TranslateTransform.YProperty, new DoubleAnimation(from, 0, Ms(320)) { EasingFunction = ease });
        }

        void Next()
        {
            if (page == 2) Gather();
            else if (page == 5) Close();
            else Show(page + 1);
        }

        void UpdateBar()
        {
            if (page == 2 && env != null) ShowSpace();
            if (page == 0) return;
            Button next = El<Button>("NextBtn"), back = El<Button>("BackBtn");
            TextBlock text = El<TextBlock>("BarText");
            back.Visibility = page > 1 ? Visibility.Visible : Visibility.Collapsed;
            next.Content = page == 2 ? "켜 둔 것 모두 모으기" : page == 5 ? "마치기" : "다음";
            next.IsEnabled = true; text.Text = "";
            if (page == 1)
            {
                next.IsEnabled = Ready;
                text.Text = Ready ? "" : "세 가지를 확인하고 표시하면 다음으로 갈 수 있어요.";
            }
            else if (page == 2)
            {
                List<Target> c = Chosen();
                bool can = practice || Build.AllowRealClean;
                next.IsEnabled = can && Ready && c.Count > 0 && !Busy;
                text.Text = !can ? "살펴보기판이라 모으기는 연습 모드에서만 돼요."
                    : !Ready ? "먼저 첫 화면의 세 가지를 확인하고 표시해 주세요."
                    : c.Count == 0 ? "모을 것을 하나 이상 켜 주세요."
                    : "켜 둔 " + c.Count + "가지 · " + Fs.Pretty(c.Sum(delegate(Target t) { return t.Size; })) + "를 한 번에 모아요. 지우지 않아요.";
            }
        }

        // ── ① 떼어 내기 ──
        bool Ready
        {
            get { return new[] { "C1", "C2", "C3" }.All(delegate(string n) { return El<CheckBox>(n).IsChecked == true; }); }
        }

        void Recheck()
        {
            attached = env.FindAttached();
            List<OutsideRow> list = attached.Select(delegate(Attached a)
            {
                OutsideRow r = new OutsideRow();
                r.Name = a.Name; r.HowTo = a.HowTo; r.Sep = Line; r.Glyph = a.Name.Contains("저장소") ? "\uE88E" : "\uE753";
                r.Kind = a.Kind;
                r.SignOut = (a.Kind == "gdrive" || (a.Kind == "onedrive" && !practice)) && CanGather ? Visibility.Visible : Visibility.Collapsed;
                return r;
            }).ToList();
            if (list.Count > 0) list[0].Sep = NoLine;
            El<ItemsControl>("OutsideList").ItemsSource = list;
            El<StackPanel>("OutsideBox").Visibility = list.Count > 0 ? Visibility.Visible : Visibility.Collapsed;
            El<Border>("ForceBox").Visibility = list.Count > 0 && CanGather ? Visibility.Visible : Visibility.Collapsed;
            ShowGate();
        }

        // 구글 드라이브 로그아웃: 프로그램을 끄고 로그인 폴더를 모음 폴더로 옮겨요. 드라이브 안의 파일은 건드리지 않아요.
        public void SignOutDrive()
        {
            Ask("구글 드라이브를 로그아웃할까요?",
                "먼저 확인해 주세요. 화면 오른쪽 아래 드라이브 그림을 눌렀을 때 「모두 동기화됨」이라고 나와야 해요. 아직 올라가는 중인 파일이 있으면 기다렸다가 해 주세요.\n\n하는 일\n· 구글 드라이브 프로그램을 꺼요.\n· 이 컴퓨터에 남은 드라이브 로그인 폴더를 모음 폴더로 옮겨요.\n\n드라이브 안의 파일은 건드리지 않아요. 「모아 둔 폴더」에서 되돌리면 다시 로그인된 상태가 돼요.",
                "로그아웃하기", false, null, delegate
            {
                Work("로그아웃하는 중이에요", delegate { return vault.SignOutDrive(); }, delegate(object o)
                {
                    MoveResult r = (MoveResult)o;
                    if (fake != null && r.Failed.Count == 0) fake.RemoveAll(delegate(Attached a) { return a.Kind == "gdrive"; });
                    Recheck(); FillBoxes(); Rescan();
                    Tell(r.Failed.Count == 0 ? "구글 드라이브를 로그아웃했어요" : "로그아웃하지 못했어요",
                        r.Failed.Count == 0 ? "드라이브 프로그램을 끄고 로그인 폴더를 모음 폴더로 옮겼어요.\n컴퓨터를 다시 켜면 드라이브가 로그인 화면으로 열려요." : string.Join("\n", r.Failed.ToArray()));
                });
            });
        }

        public void SignOutOneDrive()
        {
            Ask("원드라이브를 로그아웃할까요?",
                "먼저 확인해 주세요. 원드라이브에 올라가는 중인 파일이 없어야 해요.\n\n하는 일\n· 원드라이브 프로그램을 꺼요.\n· 계정 기록과 설정 폴더를 모음 폴더로 옮기고, 이 컴퓨터의 원드라이브 계정 기록을 비워요.\n\n원드라이브 폴더 안의 파일은 건드리지 않아요. 로그아웃한 뒤에도 그 폴더는 모으지 않아요.",
                "로그아웃하기", false, null, delegate
            {
                Work("로그아웃하는 중이에요", delegate { return vault.SignOutOneDrive(); }, delegate(object o)
                {
                    MoveResult r = (MoveResult)o;
                    Recheck(); FillBoxes(); Rescan();
                    Tell(r.Failed.Count == 0 ? "원드라이브를 로그아웃했어요" : "로그아웃하지 못했어요",
                        r.Failed.Count == 0 ? "원드라이브를 끄고 계정 기록을 모음 폴더로 옮겼어요.\n다시 켜면 원드라이브가 로그인 화면으로 열려요." : string.Join("\n", r.Failed.ToArray()) + "\n\n원드라이브 설정 → 계정 → 「이 PC 연결 해제」로 직접 해 주세요. 그대로 두어도 원드라이브 폴더 안은 모으지 않아요.");
                });
            });
        }

        // 한 번에 모두 로그아웃·종료하고 넘어가기
        public void ForceAll()
        {
            Ask("모두 끄고 로그아웃할까요?",
                "한 번만 확인해 주세요.\n· 구글 드라이브에 올라가는 중인 파일이 없어야 해요. 드라이브 그림을 눌러 「모두 동기화됨」인지 봐 주세요.\n· 쓰던 글이 있으면 먼저 저장해 주세요.\n\n하는 일\n· 구글 드라이브를 끄고 로그아웃해요(로그인 폴더를 모음 폴더로 옮겨요).\n· 원드라이브를 끄고 로그아웃해요(계정 기록을 모음 폴더로 옮겨요).\n· 카카오톡, 쿨메신저, 크롬, 엣지, 웨일을 꺼요.\n· USB처럼 끌 수 없는 것은 건너뛰어요.\n\n드라이브, 원드라이브, USB 안의 파일은 건드리지 않고 모으지도 않아요.",
                "모두 끄고 로그아웃", false, null, delegate
            {
                Work("끄는 중이에요", delegate { return vault.ForceDetach(); }, delegate(object o)
                {
                    List<string> did = (List<string>)o;
                    if (fake != null) fake.RemoveAll(delegate(Attached a) { return a.Kind == "gdrive"; });
                    foreach (string n in new[] { "C1", "C2", "C3" }) El<CheckBox>(n).IsChecked = true;
                    Recheck(); FillBoxes(); Rescan();
                    string left = attached.Count == 0 ? "" : "\n\n아직 이어져 있는 것\n" + string.Join("\n", attached.Select(delegate(Attached a) { return "· " + a.Name; }).ToArray()) + "\n이 안의 파일은 모으지 않아요.";
                    Tell("모두 껐어요", (did.Count == 0 ? "끌 것이 없었어요." : string.Join("\n", did.Select(delegate(string d) { return "· " + d; }).ToArray())) + left + "\n\n「다음」을 눌러 주세요.");
                });
            });
        }

        void ShowGate()
        {
            bool clear = attached.Count == 0;
            El<Ellipse>("GateDot").Fill = clear ? B("#34C759") : B("#FF9F0A");
            El<TextBlock>("GateGlyph").Text = clear ? "\uE73E" : "\uE7BA";
            El<TextBlock>("GateTitle").Text = clear ? "이어진 것이 없어요" : attached.Count + "가지가 이어져 있어요";
            El<TextBlock>("GateText").Text = clear ? (Ready ? "준비가 끝났어요. 다음으로 가세요." : "아래 세 가지를 확인하고 표시해 주세요.")
                : "떼지 않아도 모을 수 있어요. 이 안의 파일은 찾지도 모으지도 않아요.\n컴퓨터를 넘기기 전에는 꼭 로그아웃해 주세요.";
            UpdateBar();
        }

        // ── ② 골라서 모으기 ──
        void Rescan()
        {
            // 찾는 중이면 끝난 뒤에 한 번 더 찾아요(그 사이 바뀐 것을 놓치지 않게).
            if (scanner.IsBusy) { scanAgain = true; return; }
            if (worker.IsBusy) return;
            El<TextBlock>("ScanText").Text = "";
            ShowScanning(true);
            rows = new List<PickRow>();
            El<ItemsControl>("Groups").ItemsSource = null;
            El<StackPanel>("KeptBox").Visibility = Visibility.Collapsed;
            UpdateBar();
            scanner.RunWorkerAsync(custom.ToArray());
        }

        void Scanned(object o, RunWorkerCompletedEventArgs a)
        {
            if (scanAgain) { scanAgain = false; Rescan(); return; }
            ShowScanning(false);
            Action prune = delegate { PruneVault(); };
            if (a.Error != null) { El<TextBlock>("ScanText").Text = "찾다가 멈췄어요: " + a.Error.Message; return; }
            ScanResult res = (ScanResult)a.Result;
            rows = new List<PickRow>();
            List<PickGroup> groups = new List<PickGroup>();
            foreach (IGrouping<string, Target> g in res.Targets.GroupBy(delegate(Target t) { return t.Group; }))
            {
                PickGroup pg = new PickGroup();
                pg.Name = g.Key.Substring(g.Key.IndexOf(' ') + 1);
                pg.CanRun = CanGather && g.Any(delegate(Target t) { return t.Blocked == null || t.Closable; });
                pg.Rows = new List<PickRow>();
                foreach (Target t in g)
                {
                    PickRow r = new PickRow();
                    r.T = t; r.Title = t.Title; r.CanPick = t.Blocked == null || t.Closable; r.CanRun = r.CanPick && CanGather;
                    r.Note = t.Closable ? "지금 켜져 있어요. 모을 때 닫고 나서 모아요.\n" + t.Note : t.Blocked ?? t.Note; r.NoteBrush = t.IsCert || (t.Blocked != null && !t.Closable) ? Warn : Soft;
                    r.SizeText = Fs.Pretty(t.Size) + (t.More ? " 넘게" : "");
                    r.Sep = pg.Rows.Count == 0 ? NoLine : Line;
                    r.On = t.Recommended;
                    PickRow rr = r;
                    r.Changed = delegate { if (rr.On && rr.T.IsCert) WarnCert(); UpdateBar(); };
                    pg.Rows.Add(r); rows.Add(r);
                }
                groups.Add(pg);
            }
            prune();
            El<ItemsControl>("Groups").ItemsSource = groups;
            El<ItemsControl>("KeptList").ItemsSource = res.Skipped;
            El<StackPanel>("KeptBox").Visibility = res.Skipped.Count > 0 ? Visibility.Visible : Visibility.Collapsed;
            scans++;
            string nth = scans > 1 ? scans + "번째로 다시 찾았어요. " : "";
            El<TextBlock>("ScanText").Text = rows.Count == 0 ? nth + "모을 것을 찾지 못했어요. 이미 깨끗해요."
                : nth + (scans > 1 ? "아직 " + rows.Count + "가지가 남아 있어요." : rows.Count + "가지를 찾았어요.")
                  + "\n하나씩 「이것만 모으기」를 누르거나, 켜 둔 것을 아래 단추로 한 번에 모아요.";
            UpdateBar();
        }

        // 인증서를 켜면 한 번 알려요.
        bool certWarned;
        void WarnCert()
        {
            if (certWarned) return;
            certWarned = true;
            Tell("인증서도 모을까요?", CertText + "\n\n이 컴퓨터를 계속 쓴다면 다시 꺼 주세요.\n컴퓨터를 넘길 때만 켜고, USB 등에 먼저 복사해 두세요.");
        }
        const string CertText = "인증서를 모으면 이 컴퓨터에서 업무포털 같은 곳에 인증서로 로그인할 수 없어요. 제자리로 되돌리면 다시 돼요.";

        public void TurnOn(string id) { rows.First(delegate(PickRow x) { return x.T.Id == id; }).On = true; }
        public bool IsOn(string id) { return rows.Any(delegate(PickRow x) { return x.T.Id == id && x.On; }); }

        void ShowScanning(bool on)
        {
            El<Border>("ScanBox").Visibility = on ? Visibility.Visible : Visibility.Collapsed;
            RotateTransform spin = (RotateTransform)El<System.Windows.Shapes.Path>("ScanSpin").RenderTransform;
            if (on)
            {
                El<TextBlock>("ScanCount").Text = "0"; El<TextBlock>("ScanWhere").Text = ""; El<TextBlock>("ScanStep").Text = "1단계";
                El<TextBlock>("ScanTitle").Text = "어디에 무엇이 있는지 살펴보는 중";
                El<Border>("ScanBar").BeginAnimation(WidthProperty, null); El<Border>("ScanBar").Width = 0;
                if (motion) spin.BeginAnimation(RotateTransform.AngleProperty, new DoubleAnimation(0, 360, new Duration(TimeSpan.FromSeconds(1.2))) { RepeatBehavior = RepeatBehavior.Forever });
            }
            else spin.BeginAnimation(RotateTransform.AngleProperty, null);
            ShowSpace();
        }

        // 모을 곳의 남은 공간과 켜 둔 것의 크기. 같은 디스크 안에서 자리만 옮기므로 모아도 공간은 줄지 않아요.
        void ShowSpace()
        {
            TextBlock text = El<TextBlock>("SpaceText");
            Border used = El<Border>("SpaceUsed");
            try
            {
                DriveInfo d = new DriveInfo(System.IO.Path.GetPathRoot(Fs.Norm(env.VaultHome)));
                long free = d.AvailableFreeSpace, total = d.TotalSize;
                List<Target> c = Chosen();
                long pick = c.Sum(delegate(Target t) { return t.Size; });
                bool more = c.Any(delegate(Target t) { return t.More; });
                double track = ((FrameworkElement)used.Parent).ActualWidth;
                used.Width = total > 0 && track > 0 ? track * (total - free) / total : 0;
                bool low = free < 300L * 1024 * 1024;
                used.Background = low ? Warn : B("#8E8E93");
                string name = d.Name.TrimEnd('\\');
                text.Foreground = low ? Warn : B("#3A3A3C");
                text.Text = name + " 남은 공간 " + Fs.Pretty(free) + " (전체 " + Fs.Pretty(total) + ")"
                    + (rows.Count == 0 ? "" : " · 켜 둔 것 " + Fs.Pretty(pick) + (more ? " 넘게" : ""))
                    + (low ? "\n남은 공간이 아주 적어요. 모으기 전에 공간을 조금 비워 주세요."
                           : "\n같은 디스크 안에서 자리만 옮겨서, 모아도 남은 공간은 줄지 않아요."
                             + (rows.Count == 0 ? "" : " 나중에 USB로 옮길 때는 USB에 " + Fs.Pretty(pick) + (more ? " 넘게" : "") + "가 필요해요."));
            }
            catch (IOException) { text.Text = ""; used.Width = 0; }
            catch (ArgumentException) { text.Text = ""; used.Width = 0; }
        }

        List<Target> Chosen()
        {
            return rows.Where(delegate(PickRow r) { return r.On; }).Select(delegate(PickRow r) { return r.T; }).ToList();
        }

        public void CheckRecommended(bool on)
        {
            foreach (PickRow r in rows) r.On = on && r.T.Recommended;
        }

        void RowClick(object o, RoutedEventArgs a)
        {
            Button b = a.OriginalSource as Button;
            if (b == null) return;
            string tag = b.Tag as string;
            if (tag == "group")
            {
                PickGroup g = b.DataContext as PickGroup;
                if (g != null) Gather(g.Rows.Where(delegate(PickRow x) { return x.CanPick; }).Select(delegate(PickRow x) { return x.T; }).ToList(), "「" + g.Name + "」 묶음", false);
                return;
            }
            PickRow r = b.DataContext as PickRow;
            if (r == null) return;
            if (tag == "one") { Gather(new List<Target> { r.T }, "「" + r.Title + "」", false); return; }
            if (tag != "inside") return;
            const int max = 200;
            string body = string.Join("\n", r.T.Paths.Take(max).ToArray());
            if (r.T.Paths.Count > max) body += "\n… 그리고 " + (r.T.Paths.Count - max) + "개 더";
            Tell(r.Title, body);
        }

        void AddFolder()
        {
            using (System.Windows.Forms.FolderBrowserDialog d = new System.Windows.Forms.FolderBrowserDialog())
            {
                d.Description = "함께 모을 폴더를 골라 주세요"; d.ShowNewFolderButton = false;
                if (d.ShowDialog() != System.Windows.Forms.DialogResult.OK) return;
                AddFolderPath(d.SelectedPath);
            }
        }

        public void AddFolderPath(string path)
        {
            string no = Guard.WhyNotCustom(env, path);
            if (no != null) { Tell("이 폴더는 더할 수 없어요", no); return; }
            if (!custom.Contains(path)) custom.Add(path);
            Rescan();
        }

        bool CanGather { get { return practice || Build.AllowRealClean; } }

        // 모을 폴더 정하기
        void PickVault()
        {
            using (System.Windows.Forms.FolderBrowserDialog d = new System.Windows.Forms.FolderBrowserDialog())
            {
                d.Description = "어느 폴더 안에 모을까요? 그 안에 「" + Env.VaultName + "」 폴더를 만들어요."; d.ShowNewFolderButton = true;
                d.SelectedPath = env.VaultParent;
                if (d.ShowDialog() == System.Windows.Forms.DialogResult.OK) SetVault(d.SelectedPath);
            }
        }

        public void SetVault(string folder)
        {
            if (worker.IsBusy) return;
            string no = env.SetVault(folder, true);
            if (no != null) { Tell("여기에는 모을 수 없어요", no + "\n\n" + folder); return; }
            // 다시 찾지 않아요. 이미 찾은 목록은 그대로 두고 모을 곳만 바꿔요.
            ShowVault(); FillBoxes();
            List<string> skipped = PruneVault();
            if (skipped.Count > 0) Tell("모을 폴더를 바꿨어요", "모을 폴더가 들어 있는 것은 모으지 않아요.\n" + string.Join("\n", skipped.Select(delegate(string x) { return "· " + x; }).ToArray()));
            UpdateBar();
        }

        // 찾은 목록에서 모음 폴더 자신과, 모음 폴더를 품은 폴더를 빼요(자기 안으로 옮겨지지 않게).
        List<string> PruneVault()
        {
            List<string> gone = new List<string>();
            foreach (PickRow r in rows)
                r.T.Paths.RemoveAll(delegate(string p)
                {
                    bool hit = false;
                    foreach (string v in env.AllVaults()) if (Fs.IsUnder(v, p) || Fs.IsUnder(System.IO.Path.GetDirectoryName(v), p)) hit = true;
                    if (hit) gone.Add(p);
                    return hit;
                });
            return gone;
        }

        void ShowVault()
        {
            El<TextBlock>("VaultText").Text = env.VaultHome;
            ShowSpace();
            El<Button>("VaultReset").Visibility = Fs.Same(env.VaultHome, env.DefaultVault) ? Visibility.Collapsed : Visibility.Visible;
            TextBlock note = El<TextBlock>("VaultNote");
            bool other = !practice && env.OtherDrives.Count > 0;
            note.Text = "다른 디스크에 있는 것은 그 디스크의 「" + Env.VaultName + "」 폴더에 모아요. 디스크를 건너 옮기지 않아서 빨라요.";
            note.Visibility = other ? Visibility.Visible : Visibility.Collapsed;
        }

        void Gather() { Gather(Chosen(), "켜 둔 " + Chosen().Count + "가지", true); }

        // 메신저와 브라우저를 한 번에 로그아웃 상태로
        public void LogoutAll()
        {
            List<Target> c = rows.Where(delegate(PickRow x) { return x.CanPick && (x.T.Group.StartsWith("2.") || x.T.Group.StartsWith("4.")); }).Select(delegate(PickRow x) { return x.T; }).ToList();
            if (c.Count == 0) { Tell("로그아웃할 것이 없어요", "메신저와 브라우저의 로그인 흔적을 찾지 못했어요."); return; }
            Gather(c, "메신저·브라우저 로그인 " + c.Count + "가지", false);
        }

        // 하나만, 묶음만, 켜 둔 것 모두: 어느 것이든 같은 길로 모아요.
        void Gather(List<Target> c, string what, bool thenShowBoxes)
        {
            if (!CanGather) { Tell("살펴보기판이에요", "모으기는 연습 모드에서만 돼요."); return; }
            Recheck();
            if (!Ready) { Show(1); return; }
            if (c.Count == 0) return;
            string[] open = c.Where(delegate(Target t) { return t.Closable; }).Select(delegate(Target t) { return t.Folder; }).ToArray();
            string closing = open.Length == 0 ? "" : "\n\n켜져 있는 프로그램은 닫고 나서 모아요: " + string.Join(", ", open) + "\n쓰던 글이 있으면 먼저 저장해 주세요.";
            Ask(what + "을(를) 모을까요?", (c.Any(delegate(Target t) { return t.IsCert; }) ? CertText + "\n\n" : "") + "여기로 옮겨요.\n" + env.VaultHome + closing + "\n\n지우지 않아요. 「모아 둔 폴더」에서 제자리로 되돌릴 수 있어요.", "모으기", false, null, delegate
            {
                if (!practice) Log.Write("모으기 시작: " + what + " → " + (Fs.Same(env.VaultHome, env.DefaultVault) ? "처음 자리" : "바꾼 자리"));
                Work("모으는 중이에요", delegate { return vault.Move(c, delegate(string title) { Dispatcher.BeginInvoke(new Action(delegate { El<TextBlock>("BusyText").Text = "모으는 중이에요\n" + title; })); }, true); }, delegate(object o)
                {
                    MoveResult r = (MoveResult)o;
                    if (!practice) Log.Write("모으기 끝: 옮김 " + r.Moved + " · 못 함 " + r.Failed.Count + (r.Stopped != null ? " · 멈춤" : ""));
                    Rescan(); FillBoxes();
                    if (thenShowBoxes) Show(3);
                    Tell(r.Stopped != null ? "도중에 멈췄어요" : r.Failed.Count > 0 ? "모았지만 못 한 것이 있어요" : "모두 모았어요",
                        Summary(r.Moved + "개를 모음 폴더로 옮겼어요." + (thenShowBoxes ? "" : "\n남은 것이 있는지 다시 찾고 있어요."), r));
                });
            });
        }

        static string Summary(string head, MoveResult r)
        {
            StringBuilder b = new StringBuilder();
            if (r.Stopped != null) b.AppendLine(r.Stopped).AppendLine();
            b.Append(head);
            if (r.Failed.Count > 0)
            {
                b.AppendLine().AppendLine().AppendLine("못 한 것 " + r.Failed.Count + "개");
                foreach (string f in r.Failed.Take(12)) b.AppendLine("· " + f);
                if (r.Failed.Count > 12) b.AppendLine("… 그리고 " + (r.Failed.Count - 12) + "개 더");
            }
            return b.ToString();
        }

        // ── ③ 옮기기 · 지우기 ──
        void FillBoxes()
        {
            List<BoxRow> list = new List<BoxRow>();
            foreach (string s in vault.Sessions())
            {
                BoxRow r = new BoxRow();
                r.Where = s; r.Title = When(System.IO.Path.GetFileName(s)) + "에 모은 것";
                r.Info = "크기를 세는 중이에요";
                try { r.Inside = string.Join(" · ", Directory.GetDirectories(s).Select(delegate(string d)
                {
                    string n = System.IO.Path.GetFileName(d), who = n.EndsWith("인증서") ? Certs.OwnersIn(d) : "";
                    return who.Length > 0 ? n + " (" + who + ")" : n;
                }).ToArray()); }
                catch (IOException) { r.Inside = ""; }
                catch (UnauthorizedAccessException) { r.Inside = ""; }
                list.Add(r);
            }
            list.Reverse();
            El<ItemsControl>("Boxes").ItemsSource = list;
            // 크기는 뒤에서 세요. 크롬 폴더처럼 파일이 수만 개면 화면이 한참 멈춘 것처럼 보였어요.
            System.Threading.ThreadPool.QueueUserWorkItem(delegate
            {
                foreach (BoxRow r in list)
                {
                    long size = 0; int n = 0;
                    bool all = Fs.Measure(r.Where, ref size, ref n, null, 50000);
                    string text = Fs.Pretty(size) + (all ? "" : " 넘게") + " · 파일 " + Math.Max(0, n - 1).ToString("#,0") + "개" + (all ? "" : " 넘게");
                    BoxRow row = r;
                    Dispatcher.BeginInvoke(new Action(delegate { row.Info = text; }));
                }
            });
            El<Border>("NoBox").Visibility = list.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
        }

        // 20261224-203011-123 → 12월 24일 오후 8:30
        static string When(string stamp)
        {
            DateTime d;
            if (stamp.Length < 15 || !DateTime.TryParseExact(stamp.Substring(0, 15), "yyyyMMdd-HHmmss", null, System.Globalization.DateTimeStyles.None, out d)) return stamp;
            return d.Month + "월 " + d.Day + "일 " + (d.Hour < 12 ? "오전 " : "오후 ") + (d.Hour % 12 == 0 ? 12 : d.Hour % 12) + ":" + d.Minute.ToString("00");
        }

        void BoxClick(object o, RoutedEventArgs a)
        {
            Button b = a.OriginalSource as Button;
            BoxRow r = b == null ? null : b.DataContext as BoxRow;
            if (r == null) return;
            string what = b.Tag as string;
            if (what == "open") Open(r.Where);
            else if (what == "restore") RestoreBox(r.Where);
        }

        public void RestoreBox(string session)
        {
            Ask("모두 제자리로 되돌릴까요?", "모아 둔 파일이 원래 있던 곳으로 돌아가요.\n같은 이름이 이미 있으면 덮어쓰지 않고,\n이름 뒤에 「되돌림」을 붙여요.", "되돌리기", false, null, delegate
            {
                Work("되돌리는 중이에요", delegate { return vault.Restore(session); }, delegate(object o)
                {
                    MoveResult r = (MoveResult)o;
                    FillBoxes(); Rescan();
                    Tell(r.Failed.Count == 0 ? "되돌렸어요" : "되돌리지 못한 것이 있어요", Summary(r.Moved + "개를 제자리로 되돌렸어요.", r));
                });
            });
        }

        void Open(string what)
        {
            try { Process.Start(what); }
            catch (Win32Exception x) { Tell("열지 못했어요", x.Message); }
            catch (FileNotFoundException x) { Tell("열지 못했어요", x.Message); }
        }

        // ── ④ 프로그램 ──
        bool showKept;

        void FillApps()
        {
            List<InstalledApp> all = Apps.List(env);
            int remove = all.Count(delegate(InstalledApp a) { return a.Remove != null; }), keep = all.Count(delegate(InstalledApp a) { return a.Keep != null; });
            int check = all.Count - remove - keep;
            List<AppRow> list = new List<AppRow>();
            foreach (InstalledApp a in all)
            {
                if (a.Keep != null && !showKept) continue;
                AppRow r = new AppRow();
                r.App = a; r.Name = a.Name;
                r.Info = string.Join(" · ", new[] { a.Keep ?? a.Remove, a.Publisher, a.Date }.Where(delegate(string s) { return !string.IsNullOrEmpty(s); }).ToArray());
                if (a.Keep != null) { r.Tag = "남겨요"; r.TagBack = B("#F0F0F3"); r.TagFore = Faint; r.NameFore = Faint; }
                else if (a.Remove != null) { r.Tag = "지워요"; r.TagBack = B("#FFE5E0"); r.TagFore = B("#B3261E"); r.NameFore = Ink; }
                else { r.Tag = "확인 필요"; r.TagBack = B("#FFF1DB"); r.TagFore = B("#9A5200"); r.NameFore = Ink; }
                r.CanRemove = a.Keep == null ? Visibility.Visible : Visibility.Collapsed;
                r.Sep = list.Count == 0 ? NoLine : Line;
                list.Add(r);
            }
            appRows = list;
            El<ItemsControl>("AppList").ItemsSource = list;
            El<Border>("AppCard").Visibility = list.Count > 0 ? Visibility.Visible : Visibility.Collapsed;
            El<Border>("NoApps").Visibility = list.Count > 0 ? Visibility.Collapsed : Visibility.Visible;
            El<Button>("AppsAll").Content = showKept ? "남기는 것 숨기기" : "남기는 것도 보기 (" + keep + ")";
            El<TextBlock>("AppsText").Text = "기본 프로그램(윈도우, 학교 업무, 보안, 프린터용) " + keep + "개는 남겨요.\n지우면 좋은 것 " + remove + "개, 확인이 필요한 것 " + check + "개가 있어요. 하나씩 「제거 창 열기」를 눌러 지워 주세요.";
        }

        List<AppRow> appRows = new List<AppRow>();

        void AppClick(object o, RoutedEventArgs a)
        {
            Button b = a.OriginalSource as Button;
            AppRow r = b == null ? null : b.DataContext as AppRow;
            if (r == null || (b.Tag as string) != "remove") return;
            RemoveApp(r.App);
        }

        public void RemoveApp(InstalledApp app)
        {
            if (practice) { Tell("연습에서는 열지 않아요", "진짜로 할 때는 「" + app.Name + "」의 제거 창이 열려요.\n그 창에서 선생님이 직접 눌러서 지워요."); return; }
            Ask("「" + app.Name + "」 제거 창을 열까요?", "이 프로그램의 제거 창이 열려요. 지우는 것은 그 창에서 선생님이 직접 눌러요.\n\n학교에서 쓰는 프로그램인지 모르겠으면 그만두고 정보 담당 선생님께 물어봐 주세요.\n지운 뒤에는 「다시 보기」를 누르면 목록에서 사라져요.", "제거 창 열기", false, null, delegate
            {
                try
                {
                    ProcessStartInfo si = new ProcessStartInfo("cmd.exe", "/c \"" + app.Command + "\"");
                    si.UseShellExecute = false; si.CreateNoWindow = true;
                    Process.Start(si);
                }
                catch (Win32Exception) { Open("ms-settings:appsfeatures"); }
            });
        }

        // ── ⑤ 직접 할 일 ──
        void ShowDone()
        {
            bool all = todos.All(delegate(TodoRow t) { return t.On; });
            Border box = El<Border>("DoneBox");
            box.BeginAnimation(OpacityProperty, new DoubleAnimation(all ? 1 : 0, Ms(300)));
        }

        // ── 묻는 창 · 일하는 중 ──
        void Tell(string title, string body) { Ask(title, body, "확인", false, null, null); }

        void Ask(string title, string body, string ok, bool danger, string mustType, Action onOk)
        {
            sheetOk = onOk; sheetMustType = mustType;
            El<TextBlock>("SheetTitle").Text = title;
            El<TextBlock>("SheetBody").Text = body;
            Button okBtn = El<Button>("SheetOk");
            okBtn.Content = ok; okBtn.Background = danger ? B("#E30000") : B("#0071E3");
            El<Button>("SheetCancel").Visibility = onOk == null ? Visibility.Collapsed : Visibility.Visible;
            TextBox input = El<TextBox>("SheetInput");
            input.Text = "";
            El<StackPanel>("SheetInputBox").Visibility = mustType == null ? Visibility.Collapsed : Visibility.Visible;
            El<TextBlock>("SheetInputHint").Text = mustType == null ? "" : "계속하려면 아래 칸에 「" + mustType + "」라고 써 주세요.";
            okBtn.IsEnabled = SheetInputOk();
            Grid sheet = El<Grid>("Sheet");
            sheet.Visibility = Visibility.Visible;
            if (motion)
            {
                sheet.BeginAnimation(OpacityProperty, new DoubleAnimation(0, 1, Ms(160)));
                ScaleTransform st = (ScaleTransform)El<Border>("SheetCard").RenderTransform;
                st.BeginAnimation(ScaleTransform.ScaleXProperty, new DoubleAnimation(0.94, 1, Ms(240)) { EasingFunction = ease });
                st.BeginAnimation(ScaleTransform.ScaleYProperty, new DoubleAnimation(0.94, 1, Ms(240)) { EasingFunction = ease });
            }
            if (mustType != null) input.Focus(); else okBtn.Focus();
        }

        bool SheetInputOk() { return sheetMustType == null || El<TextBox>("SheetInput").Text.Trim() == sheetMustType; }

        void HideSheet() { El<Grid>("Sheet").Visibility = Visibility.Collapsed; sheetOk = null; }

        public void PressOk()
        {
            if (!SheetInputOk()) return;
            Action a = sheetOk;
            HideSheet();
            if (a != null) a();
        }

        void Work(string text, Func<object> job, Action<object> done)
        {
            // 파일을 찾는 중(scanner)이어도 일은 시작해요. 찾는 데 몇 분씩 걸릴 수 있어서 기다리게 하지 않아요.
            if (worker.IsBusy) { Tell("잠시만요", "아직 앞의 일을 하고 있어요. 끝나면 다시 눌러 주세요."); return; }
            Grid layer = El<Grid>("BusyLayer");
            RotateTransform spin = (RotateTransform)El<System.Windows.Shapes.Path>("Spin").RenderTransform;
            RunWorkerCompletedEventHandler h = null;
            h = delegate(object o, RunWorkerCompletedEventArgs a)
            {
                worker.RunWorkerCompleted -= h;
                layer.Visibility = Visibility.Collapsed;
                spin.BeginAnimation(RotateTransform.AngleProperty, null);
                if (a.Error != null) { Log.Write("오류(일): " + a.Error); Tell("하다가 멈췄어요", a.Error.Message + "\n\n옮겨진 파일은 「모아 둔 폴더」에 그대로 있어요."); }
                else done(a.Result);
                if (!scanner.IsBusy && scanAgain) { scanAgain = false; Rescan(); }
                UpdateBar();
            };
            worker.RunWorkerCompleted += h;
            El<TextBlock>("BusyText").Text = text;
            layer.Visibility = Visibility.Visible;
            if (motion) spin.BeginAnimation(RotateTransform.AngleProperty, new DoubleAnimation(0, 360, new Duration(TimeSpan.FromSeconds(1))) { RepeatBehavior = RepeatBehavior.Forever });
            worker.RunWorkerAsync(job);
        }

        // ── 시험에서 쓰는 것 ──
        public bool Busy { get { return scanner.IsBusy || worker.IsBusy; } }
        public int Page { get { return page; } }
        public void GoTo(int n) { Show(n); }
        public void PressNext() { if (El<Button>("NextBtn").IsEnabled) Next(); }
        public bool NextEnabled { get { return El<Button>("NextBtn").IsEnabled; } }
        public bool SheetOpen { get { return El<Grid>("Sheet").Visibility == Visibility.Visible; } }
        public string SheetText { get { return El<TextBlock>("SheetTitle").Text + " | " + El<TextBlock>("SheetBody").Text; } }
        public void TypeInSheet(string s) { El<TextBox>("SheetInput").Text = s; }
        public void Detach() { if (fake != null) fake.Clear(); Recheck(); }
        public void Promise() { foreach (string n in new[] { "C1", "C2", "C3" }) El<CheckBox>(n).IsChecked = true; }
        public void TickTodos() { foreach (TodoRow t in todos) t.On = true; }
        public List<string> BoxPaths() { return vault.Sessions(); }
        public Env TestEnv { get { return env; } }
        public int RowCount { get { return rows.Count; } }
        public int Scans { get { return scans; } }
        public void DemoScan(bool on)
        {
            ShowScanning(on);
            if (!on) return;
            El<TextBlock>("ScanTitle").Text = "크기를 세는 중"; El<TextBlock>("ScanWhere").Text = "문서 › 1학기 수업자료"; El<TextBlock>("ScanCount").Text = "12,500"; El<TextBlock>("ScanStep").Text = "2단계 · 7 / 16";
            El<Border>("ScanBar").Width = ((FrameworkElement)El<Border>("ScanBar").Parent).ActualWidth * 0.48;
        }
        public int AppRowCount { get { return appRows.Count; } }
        public void ToggleKept() { showKept = !showKept; FillApps(); }
        public void RemoveFirstApp() { RemoveApp(appRows[0].App); }
        public bool AttachedHas(string kind) { return attached.Any(delegate(Attached a) { return a.Kind == kind; }); }
        public void GatherOne(string id) { PickRow r = rows.First(delegate(PickRow x) { return x.T.Id == id; }); Gather(new List<Target> { r.T }, "「" + r.Title + "」", false); }
        public void GatherGroupOf(string id) { string g = rows.First(delegate(PickRow x) { return x.T.Id == id; }).T.Group; Gather(rows.Where(delegate(PickRow x) { return x.T.Group == g && x.CanPick; }).Select(delegate(PickRow x) { return x.T; }).ToList(), "묶음", false); }
        public bool HasRow(string id) { return rows.Any(delegate(PickRow x) { return x.T.Id == id; }); }

        public void Snap(string file)
        {
            int w = (int)root.ActualWidth, h = (int)root.ActualHeight;
            RenderTargetBitmap bmp = new RenderTargetBitmap(w * 2, h * 2, 192, 192, PixelFormats.Pbgra32);
            bmp.Render(root);
            PngBitmapEncoder enc = new PngBitmapEncoder();
            enc.Frames.Add(BitmapFrame.Create(bmp));
            using (FileStream f = File.Create(file)) enc.Save(f);
        }
    }
}
