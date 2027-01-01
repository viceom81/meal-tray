// 글매무새 — 화면(WPF). 모양은 Ui.xaml, 움직임은 여기, 한글에 하는 일은 Core.cs 에 있어요.
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using System.Windows.Threading;

namespace HangulDress
{
    public static class Program
    {
        [STAThread]
        public static void Main()
        {
            bool mine;
            using (Mutex one = new Mutex(true, "HangulDress.One", out mine))
            {
                if (!mine) { MessageBox.Show("글매무새가 이미 켜져 있어요.", Build.Name); return; }
                Application app = new Application();
                app.DispatcherUnhandledException += delegate(object o, DispatcherUnhandledExceptionEventArgs e)
                {
                    e.Handled = true;
                    MainWindow w = app.MainWindow as MainWindow;
                    if (w != null) w.Tell(Hangul.Explain(e.Exception), true);
                };
                app.Run(new MainWindow(Finder.Find));
            }
        }
    }

    static class Native
    {
        [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
        [StructLayout(LayoutKind.Sequential)] public struct MONITORINFO { public int Size; public RECT All, Work; public int Flags; }
        [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
        [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
        [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
        [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int t, uint f);
        [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr h, uint f);
        [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr m, ref MONITORINFO i);
    }

    public class MainWindow : Window
    {
        readonly Func<int, object> find;
        readonly FrameworkElement ui;
        readonly BlockingCollection<Action> jobs = new BlockingCollection<Action>();   // 한글에 하는 일은 모두 한 줄로 서서 해요
        readonly DispatcherTimer watch = new DispatcherTimer();
        int hwpPid, undoTimes, undoDoc, asked;
        bool usedHangulSince;
        volatile bool stop;
        public bool Busy { get; private set; }
        Action onOk;
        public List<Bundle> Mine = Store.Load();

        Lines line = Lines.All;
        string width = "0.12mm";
        int lineColor = 0x000000, fill = 0xE9ECEF;

        static readonly string[] Always = { "함초롬바탕", "함초롬돋움", "맑은 고딕", "굴림", "돋움", "바탕", "휴먼명조", "HY헤드라인M", "나눔고딕", "나눔명조" };
        static readonly string[] LineNames = { "모두 얇은 선", "바깥만 굵게", "양옆 트기", "가로줄만", "선 없애기" };
        static readonly int[] Inks = { 0x000000, 0x1F4E9E, 0xC0392B, 0x2E7D4F, 0x7A4FA3, 0x6B7280 };
        static readonly string[] InkNames = { "검정", "파랑", "빨강", "초록", "보라", "회색" };
        static readonly int[] Fills = { 0xE9ECEF, 0xDCE9F9, 0xE3F1E6, 0xFFF3CF, 0xFCE3DC, 0xECE4F6, -1 };
        static readonly string[] FillNames = { "연회색", "연파랑", "연초록", "연노랑", "연분홍", "연보라", "색 없애기" };

        T G<T>(string n) where T : class { return ui.FindName(n) as T; }
        static SolidColorBrush B(int rgb) { SolidColorBrush b = new SolidColorBrush(Color.FromRgb((byte)(rgb >> 16), (byte)(rgb >> 8), (byte)rgb)); b.Freeze(); return b; }
        static Stream Res(string n) { return Assembly.GetExecutingAssembly().GetManifestResourceStream(n); }

        public MainWindow(Func<int, object> finder)
        {
            find = finder;
            Title = Build.Name; Width = 376; Height = 748; MinHeight = 480; WindowStyle = WindowStyle.None; ResizeMode = ResizeMode.CanMinimize;
            Topmost = true; ShowInTaskbar = true;
            Rect wa = SystemParameters.WorkArea;
            Height = Math.Min(Height, wa.Height - 24); Left = wa.Right - Width - 16; Top = wa.Top + Math.Max(0, (wa.Height - Height) / 2);
            using (Stream s = Res("Ui.xaml")) ui = (FrameworkElement)XamlReader.Load(s);
            using (Stream s = Res("app.ico")) Icon = BitmapFrame.Create(s, BitmapCreateOptions.None, BitmapCacheOption.OnLoad);
            Content = ui;
            G<TextBlock>("Ver").Text = Build.Version + " 시험판";

            Thread t = new Thread(delegate() { foreach (Action a in jobs.GetConsumingEnumerable()) a(); });
            t.SetApartmentState(ApartmentState.STA); t.IsBackground = true; t.Start();

            Wire();
            SetPin(true); SetScope(0); ShowTab(0); SetLine(Lines.All); FillBundles();
            Tell("바꿀 곳을 고르고 단추를 누르세요.", false);
            watch.Interval = TimeSpan.FromMilliseconds(500);
            watch.Tick += delegate { Watch(); };
            Loaded += delegate { watch.Start(); Look(); };
            Closed += delegate { watch.Stop(); jobs.CompleteAdding(); };
        }

        void Click(string n, Action a) { G<Button>(n).Click += delegate { a(); }; }

        void Wire()
        {
            G<Grid>("TitleBar").MouseLeftButtonDown += delegate { DragMove(); };
            Click("Quit", Close); Click("Min", delegate { WindowState = WindowState.Minimized; }); Click("Pin", delegate { SetPin(!Topmost); }); Click("Dock", SideBySide);
            for (int i = 0; i < 4; i++) { int k = i; G<RadioButton>("S" + i).Checked += delegate { SetScope(k); }; }
            for (int i = 0; i < 3; i++) { int k = i; G<RadioButton>("T" + i).Checked += delegate { ShowTab(k); }; }

            ComboBox f = G<ComboBox>("FontBox");
            XmlLanguage ko = XmlLanguage.GetLanguage("ko-kr");
            List<string> sys = new List<string>();
            foreach (FontFamily x in Fonts.SystemFontFamilies) { string n; if (!x.FamilyNames.TryGetValue(ko, out n)) n = x.Source; if (!n.StartsWith("@")) sys.Add(n); }
            foreach (string n in Always) f.Items.Add(n);
            f.Items.Add(new Separator());
            foreach (string n in sys.Distinct().Except(Always).OrderBy(x => x[0] >= 0xAC00 ? 0 : 1).ThenBy(x => x, StringComparer.CurrentCulture)) f.Items.Add(n);
            f.SelectedIndex = 0;

            G<TextBox>("SizeBox").Text = "12"; G<TextBox>("GapBox").Text = "160";
            Click("SizeDown", delegate { Step("SizeBox", -1, 1, 200); }); Click("SizeUp", delegate { Step("SizeBox", 1, 1, 200); });
            Click("GapDown", delegate { Step("GapBox", -10, 50, 500); }); Click("GapUp", delegate { Step("GapBox", 10, 50, 500); });

            Click("FontGo", delegate { Text("글꼴", new TextLook { Font = FontName }); });
            Click("SizeGo", delegate { double s; if (Num("SizeBox", 1, 200, "글자 크기는 1에서 200 사이로 적어 주세요.", out s)) Text("글자 크기", new TextLook { Size = s }); });
            Click("GapGo", delegate { double s; if (Num("GapBox", 50, 500, "줄 간격은 50에서 500 사이로 적어 주세요.", out s)) Text("줄 간격", new TextLook { Spacing = (int)s }); });
            Click("AllGo", delegate { TextLook k = Now(); if (k != null) Text("글꼴·크기·줄 간격", k); });
            Click("Bold1", delegate { Text("굵게", new TextLook { Bold = 1 }); }); Click("Bold0", delegate { Text("보통 굵기", new TextLook { Bold = 0 }); });
            Click("A1", delegate { Text("왼쪽 맞춤", new TextLook { Align = 1 }); }); Click("A3", delegate { Text("가운데 맞춤", new TextLook { Align = 3 }); }); Click("A0", delegate { Text("양쪽 맞춤", new TextLook { Align = 0 }); });

            for (int i = 0; i < Inks.Length; i++)
            {
                int c = Inks[i]; string n = InkNames[i];
                Button b = new Button { Style = (Style)ui.FindResource("Btn"), Padding = new Thickness(0), Margin = new Thickness(0, 0, 6, 0), ToolTip = n, Content = new TextBlock { Text = "가", FontWeight = FontWeights.Bold, FontSize = 15, Foreground = B(c) } };
                System.Windows.Automation.AutomationProperties.SetName(b, "글자 색 " + n);
                b.Click += delegate { Text("글자 색", new TextLook { Color = c }); };
                G<UniformGrid>("InkRow").Children.Add(b);
            }
            for (int i = 0; i < 5; i++) { Lines k = (Lines)i; Tile("LineRow", "line", LineNames[i], MiniTable(k, 0x20262E, -1, 46, 34), 46, i == 0, delegate { SetLine(k); }); }
            for (int i = 0; i < 5; i++) { int c = new[] { 0x000000, 0x5B6472, 0x1F4E9E, 0x2E7D4F, 0xC0392B }[i]; Tile("LineColorRow", "lc", new[] { "검정", "회색", "파랑", "초록", "빨강" }[i], new Rectangle { Width = 26, Height = 4, Fill = B(c) }, 30, i == 0, delegate { lineColor = c; }); }
            for (int i = 0; i < 4; i++) { string w = new[] { "0.12mm", "0.2mm", "0.3mm", "0.4mm" }[i]; Tile("LineWidthRow", "lw", w, new TextBlock { Text = w.Replace("mm", ""), FontSize = 12 }, 30, i == 0, delegate { width = w; }); }
            for (int i = 0; i < Fills.Length; i++)
            {
                int c = Fills[i];
                UIElement look = c >= 0 ? (UIElement)new Rectangle { Width = 32, Height = 26, Fill = B(c), RadiusX = 3, RadiusY = 3 } : new TextBlock { Text = "없음", FontSize = 11 };
                Tile("FillRow", "fill", FillNames[i], look, 36, i == 0, delegate { fill = c; });
            }
            Click("LineGo", delegate { TableLook k = new TableLook { HasLines = true, Lines = line, Width = width, LineColor = lineColor }; Scope s = Where; Work("표 선", s, h => h.Table(s, k)); });
            Click("FillAll", delegate { int c = fill; Scope s = Where; Work(c < 0 ? "칸 색 없애기" : "칸 배경색", s, h => h.Color(s, c, false)); });
            Click("FillHead", delegate
            {
                int c = fill; Scope s = Where;
                if (s == Scope.Pick) { Tell("첫 줄만 칠하려면 위에서 「이 표」나 「모든 표」를 골라 주세요.", true); return; }
                Work("첫 줄 색", s, h => h.Color(s, c, true));
            });
            Click("MiddleGo", delegate { Scope s = Where; Work("칸 한가운데", s, h => h.Middle(s)); });
            Click("SaveMine", SaveMine);
            Click("CheckGo", delegate { Ask("점검해 볼까요?", "한글에 새 문서를 하나 열고, 단추마다 해 본 다음 정말 바뀌었는지 확인해요. 지금 쓰던 문서는 건드리지 않아요.", "점검하기", Check); });
            Click("UndoGo", Undo);
            Click("StopGo", delegate { stop = true; });
            Click("SheetNo", delegate { CloseSheet(); });
            Click("SheetOk", delegate { Action a = onOk; CloseSheet(); if (a != null) a(); });
            PreviewKeyDown += delegate(object o, KeyEventArgs e) { if (e.Key == Key.Escape && SheetOpen) { CloseSheet(); e.Handled = true; } };
        }

        void Tile(string row, string group, string name, UIElement look, double h, bool on, Action pick)
        {
            RadioButton r = new RadioButton { Style = (Style)ui.FindResource("Tile"), GroupName = group, Content = look, Height = h, ToolTip = name, IsChecked = on };
            System.Windows.Automation.AutomationProperties.SetName(r, name);
            r.Checked += delegate { pick(); };
            G<UniformGrid>(row).Children.Add(r);
        }

        /// 표 모양을 작게 그린 그림. 단추만 보고도 어떻게 바뀔지 알 수 있게요.
        static UIElement MiniTable(Lines k, int color, int head, double w, double h)
        {
            Canvas c = new Canvas { Width = w, Height = h, SnapsToDevicePixels = true };
            double l = 4, t = 4, r = w - 4, b = h - 4, row = (b - t) / 3;
            if (head >= 0) { Rectangle q = new Rectangle { Width = r - l, Height = row, Fill = B(head) }; Canvas.SetLeft(q, l); Canvas.SetTop(q, t); c.Children.Add(q); }
            Action<double, double, double, double, double> put = delegate(double x1, double y1, double x2, double y2, double s) { c.Children.Add(new Line { X1 = x1, Y1 = y1, X2 = x2, Y2 = y2, Stroke = B(color), StrokeThickness = s }); };
            double edge = k == Lines.Thick ? 2.4 : 1;
            if (k != Lines.None)
            {
                put(l, t, r, t, edge); put(l, b, r, b, edge); put(l, t + row, r, t + row, 1); put(l, t + row * 2, r, t + row * 2, 1);
                if (k != Lines.Rows) put((l + r) / 2, t, (l + r) / 2, b, 1);
                if (k == Lines.All || k == Lines.Thick) { put(l, t, l, b, edge); put(r, t, r, b, edge); }
            }
            else for (int i = 0; i < 3; i++) for (int j = 0; j < 2; j++) put(l + 4 + j * (r - l) / 2, t + row * (i + .5), l + (r - l) / 2 - 5 + j * (r - l) / 2, t + row * (i + .5), 2);
            return c;
        }

        // ---- 고른 것 ----
        Scope Where { get { for (int i = 0; i < 4; i++) if (G<RadioButton>("S" + i).IsChecked == true) return (Scope)i; return Scope.Pick; } }
        string FontName { get { return G<ComboBox>("FontBox").SelectedItem as string ?? Always[0]; } }
        bool Num(string box, double lo, double hi, string say, out double v)
        {
            if (double.TryParse(G<TextBox>(box).Text.Trim(), NumberStyles.Float, CultureInfo.InvariantCulture, out v) && v >= lo && v <= hi) return true;
            Tell(say, true); return false;
        }
        void Step(string box, double by, double lo, double hi)
        {
            double v; if (!double.TryParse(G<TextBox>(box).Text.Trim(), NumberStyles.Float, CultureInfo.InvariantCulture, out v)) v = lo;
            G<TextBox>(box).Text = Math.Max(lo, Math.Min(hi, v + by)).ToString(CultureInfo.InvariantCulture);
        }
        TextLook Now()
        {
            double s, g;
            if (!Num("SizeBox", 1, 200, "글자 크기는 1에서 200 사이로 적어 주세요.", out s) || !Num("GapBox", 50, 500, "줄 간격은 50에서 500 사이로 적어 주세요.", out g)) return null;
            return new TextLook { Font = FontName, Size = s, Spacing = (int)g };
        }
        void SetScope(int i)
        {
            G<TextBlock>("ScopeHelp").Text = new[] { "한글에서 끌어서 고른 글자나 칸만 바꿔요.", "커서가 들어 있는 표 하나를 통째로 바꿔요.", "문서 안의 표를 모두 찾아 바꿔요. 본문은 그대로예요.", "본문과 표 안 글자를 모두 바꿔요." }[i];
        }
        void ShowTab(int i) { for (int k = 0; k < 3; k++) G<StackPanel>("P" + k).Visibility = k == i ? Visibility.Visible : Visibility.Collapsed; }
        void SetLine(Lines k) { line = k; G<TextBlock>("LineName").Text = LineNames[(int)k]; }
        void SetPin(bool on) { Topmost = on; Button p = G<Button>("Pin"); p.Content = on ? "\uE841" : "\uE718"; p.Foreground = on ? B(0x2F5D50) : B(0x4B545E); p.ToolTip = on ? "늘 위에 떠 있어요 (누르면 풀려요)" : "늘 위에 띄우기"; }

        // ---- 꾸러미 ----
        void FillBundles()
        {
            StackPanel list = G<StackPanel>("BundleList"); list.Children.Clear();
            foreach (Bundle x in Bundle.BuiltIn().Concat(Mine))
            {
                Bundle b = x;
                DockPanel d = new DockPanel();
                UIElement pic = MiniTable(b.Table.HasLines ? b.Table.Lines : Lines.None, b.Table.LineColor, b.Table.Head, 58, 44);
                DockPanel.SetDock(pic, Dock.Left); d.Children.Add(pic);
                if (b.Mine)
                {
                    Button del = new Button { Style = (Style)ui.FindResource("Bar"), Content = "\uE74D", ToolTip = "이 꾸러미 지우기" };
                    System.Windows.Automation.AutomationProperties.SetName(del, b.Name + " 지우기");
                    del.Click += delegate(object o, RoutedEventArgs e) { e.Handled = true; Ask("「" + b.Name + "」을 지울까요?", "저장해 둔 꾸러미만 지워요. 문서는 그대로예요.", "지우기", delegate { Mine.Remove(b); Store.Save(Mine); FillBundles(); Tell("꾸러미를 지웠어요.", false); }); };
                    DockPanel.SetDock(del, Dock.Right); d.Children.Add(del);
                }
                string body = b.Body.Font == null ? "본문은 그대로" : "본문 " + b.Body.Font + " " + b.Body.Size.ToString(CultureInfo.InvariantCulture) + " · " + b.Body.Spacing + "%";
                string cell = "표 안 " + b.Cell.Font + " " + b.Cell.Size.ToString(CultureInfo.InvariantCulture) + " · " + b.Cell.Spacing + "%";
                StackPanel words = new StackPanel { Margin = new Thickness(10, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center };
                words.Children.Add(new TextBlock { Text = b.Name, FontWeight = FontWeights.Bold, FontSize = 14, TextTrimming = TextTrimming.CharacterEllipsis });
                words.Children.Add(new TextBlock { Text = body, FontSize = 12, Foreground = B(0x5C6570), Margin = new Thickness(0, 3, 0, 0), TextTrimming = TextTrimming.CharacterEllipsis });
                words.Children.Add(new TextBlock { Text = cell, FontSize = 12, Foreground = B(0x5C6570), TextTrimming = TextTrimming.CharacterEllipsis });
                d.Children.Add(words);
                Button all = new Button { Style = (Style)ui.FindResource("Btn"), Height = 76, Padding = new Thickness(10, 0, 6, 0), Margin = new Thickness(0, 8, 0, 0), HorizontalContentAlignment = HorizontalAlignment.Stretch, Content = d };
                System.Windows.Automation.AutomationProperties.SetName(all, b.Name + " 꾸러미 쓰기");
                all.Click += delegate { Use(b); };
                list.Children.Add(all);
            }
        }
        public void Use(Bundle b) { Scope s = Where; Work("「" + b.Name + "」 꾸러미", s, h => h.Use(s, b), b.Body.Size > 0); }
        void SaveMine()
        {
            string n = G<TextBox>("MineName").Text.Trim();
            if (n == "") { Tell("꾸러미 이름을 적어 주세요.", true); return; }
            TextLook k = Now(); if (k == null) return;
            Mine.RemoveAll(m => m.Name == n);
            Mine.Add(new Bundle { Name = n, Mine = true, Body = k, Cell = k, Table = new TableLook { HasLines = true, Lines = line, Width = width, LineColor = lineColor, Head = fill } });
            try { Store.Save(Mine); } catch (Exception e) { Tell("저장하지 못했어요. (" + e.Message + ")", true); return; }
            G<TextBox>("MineName").Text = ""; FillBundles(); Tell("「" + n + "」으로 저장했어요.", false);
        }

        // ---- 한글에 시키기 ----
        void Text(string what, TextLook k) { Scope s = Where; Work(what, s, h => h.Text(s, k), k.Size > 0); }

        void Work(string what, Scope s, Func<Hangul, Done> act, bool size = false)
        {
            if (s == Scope.Whole && size)
                Ask("문서 전체를 바꿀까요?", "제목도 본문과 같은 크기가 돼요. 제목 크기를 그대로 두고 싶으면 본문만 끌어서 고른 다음 「고른 곳」으로 바꾸세요.\n\n바꾼 뒤에 「되돌리기」로 돌아올 수 있어요.", "바꾸기", delegate { Go(what, s, act); });
            else Go(what, s, act);
        }
        void Go(string what, Scope s, Func<Hangul, Done> act)
        {
            Start(what + " 바꾸는 중…", h =>
            {
                Done d = null; Exception bad = null; int doc = h.DocId();
                try { d = act(h); } catch (Exception e) { bad = e; }
                int n = h.Count;
                string say; bool warn = bad != null;
                if (bad != null) say = Hangul.Explain(bad) + (n > 0 ? " 바뀐 데까지는 「되돌리기」로 돌릴 수 있어요." : "");
                else
                {
                    say = what + (d.Stopped ? ": 멈췄어요." : ": 바꿨어요.");
                    if (d.Tables > 0 && s != Scope.ThisTable) say += " 표 " + d.Tables + "개.";
                    if (d.Skipped > 0) { say += " 표 " + d.Skipped + "개는 들어가지 못해 건너뛰었어요."; warn = true; }
                }
                Dispatcher.BeginInvoke((Action)delegate
                {
                    if (n > 0) { undoTimes = n; undoDoc = doc; usedHangulSince = false; }
                    Tell(say, warn);
                });
            });
        }
        void Undo()
        {
            if (undoTimes == 0) return;
            Action go = delegate
            {
                int n = undoTimes, id = undoDoc;
                Start("되돌리는 중…", h => { h.Undo(n, id); Dispatcher.BeginInvoke((Action)delegate { undoTimes = 0; Tell("방금 바꾼 것을 되돌렸어요.", false); }); });
            };
            if (usedHangulSince) Ask("되돌릴까요?", "바꾼 뒤에 한글에서 글을 더 쓰셨다면 그 글부터 되돌아가요. 더 쓰지 않으셨다면 괜찮아요.", "되돌리기", go); else go();
        }
        void Check()
        {
            Start("점검하는 중…", h =>
            {
                List<string> log = h.Check();
                int ok = log.Count(x => x.StartsWith("○"));
                Dispatcher.BeginInvoke((Action)delegate
                {
                    Tell("점검을 마쳤어요.", false);
                    Ask(ok == log.Count ? "모두 잘 돼요" : "안 되는 것이 " + (log.Count - ok) + "개 있어요", string.Join("\n", log) + "\n\n한글에 열린 점검 문서는 저장하지 않고 닫으시면 돼요.", "결과 복사", delegate { Clipboard.SetText(Build.Name + " " + Build.Version + " 점검\n" + string.Join("\n", log)); Tell("점검 결과를 복사했어요.", false); });
                });
            });
        }

        void Start(string say, Action<Hangul> act)
        {
            if (Busy) return;
            Busy = true; stop = false; Tell(say, false); Gate();
            int pid = hwpPid;
            jobs.Add(delegate
            {
                string bad = null;
                try
                {
                    object o = find(pid);
                    if (o == null) throw new Problem(NotFound);
                    Hangul h = new Hangul(o);
                    h.Stop = () => stop;
                    h.Progress = (i, n) => { if (n > 3) Dispatcher.BeginInvoke((Action)delegate { if (Busy) Tell(say + " 표 " + i + " / " + n, false); }); };
                    act(h);
                }
                catch (Exception e) { bad = Hangul.Explain(e); }
                Dispatcher.BeginInvoke((Action)delegate { Busy = false; if (bad != null) Tell(bad, true); Gate(); });
            });
        }
        const string NotFound = "켜져 있는 한글을 찾지 못했어요. 한글에서 문서를 연 다음 다시 눌러 주세요.";
        void Gate()
        {
            for (int i = 0; i < 3; i++) G<StackPanel>("P" + i).IsEnabled = !Busy;
            G<Button>("UndoGo").IsEnabled = !Busy && undoTimes > 0;
            G<Button>("UndoGo").Visibility = Busy ? Visibility.Collapsed : Visibility.Visible;
            G<Button>("StopGo").Visibility = Busy ? Visibility.Visible : Visibility.Collapsed;
        }

        // ---- 한글이 켜져 있는지 보기 ----
        void Watch()
        {
            uint pid; IntPtr w = Native.GetForegroundWindow();
            Native.GetWindowThreadProcessId(w, out pid);
            if (pid != 0 && pid != Process.GetCurrentProcess().Id)
            {
                try
                {
                    using (Process p = Process.GetProcessById((int)pid))
                        if (p.ProcessName.Equals("Hwp", StringComparison.OrdinalIgnoreCase)) { if (!Busy) usedHangulSince = true; hwpPid = (int)pid; }
                }
                catch (Exception) { }   // 그 사이에 꺼진 프로그램
            }
            if (!Busy && ++asked % 4 == 0) Look();
        }
        void Look()
        {
            if (jobs.Count > 0) return;
            int pid = hwpPid;
            jobs.Add(delegate
            {
                string name = null; bool on = false;
                try { object o = find(pid); if (o != null) { on = true; name = new Hangul(o).DocName(); } } catch (Exception) { name = on ? "한글이 다른 일을 하고 있어요" : null; }
                Dispatcher.BeginInvoke((Action)delegate
                {
                    G<Ellipse>("Dot").Fill = on ? B(0x2E8B57) : B(0xB8482F);
                    TextBlock t = G<TextBlock>("DocText");
                    t.Text = !on ? "한글에서 문서를 열어 주세요" : name ?? "한글은 켜졌는데 열린 문서가 없어요"; t.ToolTip = t.Text;
                });
            });
        }

        void SideBySide()
        {
            int pid = hwpPid;
            jobs.Add(delegate
            {
                IntPtr w = IntPtr.Zero;
                try { object o = find(pid); if (o != null) w = Finder.WindowOf(o); } catch (Exception) { }
                Dispatcher.BeginInvoke((Action)delegate
                {
                    if (w == IntPtr.Zero) { Tell(NotFound, true); return; }
                    Native.MONITORINFO m = new Native.MONITORINFO(); m.Size = Marshal.SizeOf(m);
                    Native.GetMonitorInfo(Native.MonitorFromWindow(w, 2), ref m);
                    IntPtr me = new WindowInteropHelper(this).Handle; Native.RECT r;
                    Native.GetWindowRect(me, out r);
                    int mine = r.R - r.L, x = m.Work.R - mine;
                    Native.ShowWindow(w, 9);
                    Native.SetWindowPos(w, IntPtr.Zero, m.Work.L, m.Work.T, x - m.Work.L, m.Work.B - m.Work.T, 0x14);
                    Native.SetWindowPos(me, IntPtr.Zero, x, m.Work.T, mine, m.Work.B - m.Work.T, 0x14);
                });
            });
        }

        // ---- 말하기 ----
        public void Tell(string s, bool warn) { TextBlock t = G<TextBlock>("Say"); t.Text = s; t.Foreground = warn ? B(0xA63A22) : B(0x20262E); }
        void Ask(string title, string text, string ok, Action a)
        {
            G<TextBlock>("SheetTitle").Text = title; G<TextBlock>("SheetText").Text = text; G<Button>("SheetOk").Content = ok; G<Button>("SheetNo").Content = ok == "결과 복사" ? "닫기" : "그만두기"; onOk = a;
            G<Grid>("Sheet").Visibility = Visibility.Visible; G<Button>("SheetNo").Focus();
        }
        void CloseSheet() { onOk = null; G<Grid>("Sheet").Visibility = Visibility.Collapsed; }

        // ---- 시험에서 눌러 보는 손잡이 ----
        public bool SheetOpen { get { return G<Grid>("Sheet").Visibility == Visibility.Visible; } }
        public string SheetWords { get { return G<TextBlock>("SheetTitle").Text + "\n" + G<TextBlock>("SheetText").Text; } }
        public string Said { get { return G<TextBlock>("Say").Text; } }
        public string DocLine { get { return G<TextBlock>("DocText").Text; } }
        public void Press(string n) { Button b = G<Button>(n); if (b.IsEnabled) b.RaiseEvent(new RoutedEventArgs(ButtonBase.ClickEvent)); }
        public void Choose(string n) { G<RadioButton>(n).IsChecked = true; }
        public void ChooseTile(string row, int i) { ((RadioButton)G<UniformGrid>(row).Children[i]).IsChecked = true; }
        public void Type(string n, string s) { G<TextBox>(n).Text = s; }
        public void Snap(string file)
        {
            UpdateLayout();
            RenderTargetBitmap b = new RenderTargetBitmap((int)(ActualWidth * 2), (int)(ActualHeight * 2), 192, 192, PixelFormats.Pbgra32);
            b.Render(ui);
            PngBitmapEncoder e = new PngBitmapEncoder(); e.Frames.Add(BitmapFrame.Create(b));
            using (FileStream s = File.Create(file)) e.Save(s);
        }
    }
}
