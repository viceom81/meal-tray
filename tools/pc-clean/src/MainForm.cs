// 학기말 정리 도우미 — 화면
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Windows.Forms;

namespace PcClean
{
    public static class Program
    {
        [STAThread]
        public static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using (StartForm s = new StartForm())
            {
                if (s.ShowDialog() != DialogResult.OK) return;
                Application.Run(new MainForm(s.Practice));
            }
        }
    }

    static class Ui
    {
        public static readonly Color Ink = Color.FromArgb(34, 40, 49), Soft = Color.FromArgb(92, 101, 114), Blue = Color.FromArgb(37, 99, 235),
            Red = Color.FromArgb(190, 40, 40), Green = Color.FromArgb(22, 120, 70), Paper = Color.White, Back = Color.FromArgb(244, 246, 249);
        public static Font Font(float size, bool bold) { return new Font("맑은 고딕", size, bold ? FontStyle.Bold : FontStyle.Regular); }

        public static Button Button(string text, Color back, EventHandler click)
        {
            Button b = new Button();
            b.Text = text; b.AutoSize = true; b.Padding = new Padding(10, 5, 10, 5); b.Margin = new Padding(0, 0, 10, 6);
            b.FlatStyle = FlatStyle.Flat; b.Font = Font(10.5f, true);
            bool plain = back == Paper;
            b.BackColor = back; b.ForeColor = plain ? Ink : Color.White;
            b.FlatAppearance.BorderColor = plain ? Color.FromArgb(190, 197, 207) : back;
            b.Click += click;
            return b;
        }

        public static Label Label(string text, float size, bool bold, Color c)
        {
            Label l = new Label();
            l.Text = text; l.AutoSize = true; l.Font = Font(size, bold); l.ForeColor = c; l.Margin = new Padding(0, 0, 0, 8);
            return l;
        }

        public static FlowLayoutPanel Row(params Control[] items)
        {
            FlowLayoutPanel f = new FlowLayoutPanel();
            f.AutoSize = true; f.AutoSizeMode = AutoSizeMode.GrowAndShrink; f.Dock = DockStyle.Fill; f.Margin = new Padding(0, 4, 0, 4);
            f.Controls.AddRange(items);
            return f;
        }

        // 위에서 아래로 쌓는 틀. fill 번째 줄이 남는 자리를 모두 써요.
        public static TableLayoutPanel Stack(int fill, params Control[] rows)
        {
            TableLayoutPanel t = new TableLayoutPanel();
            t.Dock = DockStyle.Fill; t.ColumnCount = 1; t.Padding = new Padding(18, 14, 18, 10); t.BackColor = Paper;
            t.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
            for (int i = 0; i < rows.Length; i++)
            {
                t.RowStyles.Add(i == fill ? new RowStyle(SizeType.Percent, 100) : new RowStyle(SizeType.AutoSize));
                if (i == fill) rows[i].Dock = DockStyle.Fill;
                t.Controls.Add(rows[i], 0, i);
            }
            t.RowCount = rows.Length;
            return t;
        }

        public static ListView List(bool check, params object[] cols)
        {
            ListView v = new ListView();
            v.View = View.Details; v.FullRowSelect = true; v.CheckBoxes = check; v.HideSelection = false; v.ShowItemToolTips = true;
            v.Font = Font(10.5f, false); v.HeaderStyle = ColumnHeaderStyle.Nonclickable;
            for (int i = 0; i < cols.Length; i += 2) v.Columns.Add((string)cols[i], (int)cols[i + 1]);
            return v;
        }
    }

    public class StartForm : Form
    {
        public bool Practice;
        public StartForm()
        {
            Text = "학기말 정리 도우미"; Font = Ui.Font(10.5f, false); BackColor = Ui.Paper;
            AutoScaleMode = AutoScaleMode.Dpi; ClientSize = new Size(640, 330);
            FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = false; StartPosition = FormStartPosition.CenterScreen;
            Button a = Ui.Button("연습하기  (가짜 파일로 끝까지 해 봐요)", Ui.Blue, delegate { Practice = true; DialogResult = DialogResult.OK; });
            Button b = Ui.Button("내 컴퓨터 살펴보기" + (Build.AllowRealClean ? "" : "  (찾아서 보여 주기만 해요)"), Ui.Paper, delegate { DialogResult = DialogResult.OK; });
            Controls.Add(Ui.Stack(4,
                Ui.Label("학기말 정리 도우미", 18, true, Ui.Ink),
                Ui.Label("컴퓨터를 다음 선생님께 넘기기 전에, 내 파일과 로그인을 한 폴더로 모아서\n옮기거나 지워요. 드라이브와 USB 안의 파일은 건드리지 않아요.", 10.5f, false, Ui.Soft),
                Ui.Row(a), Ui.Row(b),
                Ui.Label("버전 " + Build.Version, 9.5f, false, Ui.Soft)));
        }
    }

    public class MainForm : Form
    {
        readonly Env env;
        readonly Vault vault;
        readonly List<string> custom = new List<string>();
        List<Target> targets = new List<Target>();
        List<Attached> attached = new List<Attached>();
        List<Attached> fake;

        public readonly TabControl Tabs = new TabControl();
        ListView outside, picks, kept, boxes, apps;
        Label gate, sum, busy;
        CheckBox[] promises;
        Button gather;
        readonly BackgroundWorker scanner = new BackgroundWorker(), worker = new BackgroundWorker();

        public MainForm(bool practice)
        {
            if (practice)
            {
                env = PracticeKit.Create(Path.Combine(Path.GetTempPath(), "학기말정리_연습_" + DateTime.Now.ToString("HHmmssfff")));
                fake = new List<Attached>();
                fake.Add(new Attached("구글 드라이브가 켜져 있어요 (연습)", "드라이브 설정 → 환경설정 → 계정 「연결 해제」, 그다음 「종료」"));
                fake.Add(new Attached("E: 바깥 저장소가 이어져 있어요 (연습)", "USB 는 「안전하게 제거」한 뒤 뽑아요"));
                env.FindAttached = delegate { return fake; };
            }
            else env = Env.Real();
            vault = new Vault(env);

            Text = "학기말 정리 도우미 " + Build.Version;
            Font = Ui.Font(10.5f, false); BackColor = Ui.Back; ForeColor = Ui.Ink;
            AutoScaleMode = AutoScaleMode.Dpi; ClientSize = new Size(1040, 700); MinimumSize = new Size(900, 600);
            StartPosition = FormStartPosition.CenterScreen;

            Label mode = Ui.Label(practice ? "연습 모드 — 가짜 파일이에요. 마음껏 눌러 보세요."
                : Build.AllowRealClean ? "내 컴퓨터 — 한 폴더로 모은 뒤에 옮기거나 지워요."
                : "살펴보기 — 시험판이라 내 컴퓨터의 파일은 옮기지도 지우지도 않아요.", 11, true, Color.White);
            mode.AutoSize = false; mode.Dock = DockStyle.Top; mode.Height = 40; mode.TextAlign = ContentAlignment.MiddleLeft;
            mode.Padding = new Padding(16, 0, 0, 0); mode.BackColor = practice ? Ui.Green : Ui.Blue;

            Tabs.Dock = DockStyle.Fill; Tabs.Font = Ui.Font(10.5f, true); Tabs.Padding = new Point(16, 7);
            Page("① 떼어 내기", GatePage());
            Page("② 골라서 모으기", PickPage());
            Page("③ 옮기기·지우기", BoxPage());
            Page("④ 프로그램", AppPage());
            Page("⑤ 직접 할 일", HandPage());
            Controls.Add(Tabs); Controls.Add(mode);

            scanner.DoWork += delegate(object o, DoWorkEventArgs a) { a.Result = Scanner.Scan(env, custom.ToArray()); };
            scanner.RunWorkerCompleted += Scanned;
            worker.DoWork += delegate(object o, DoWorkEventArgs a) { a.Result = ((Func<object>)a.Argument)(); };
            Load += delegate { Recheck(); Rescan(); FillBoxes(); FillApps(); };
            FormClosing += delegate(object o, FormClosingEventArgs a)
            {
                if (worker.IsBusy) { a.Cancel = true; MessageBox.Show(this, "아직 일하고 있어요. 끝난 뒤에 닫아 주세요.", Text); }
            };
            FormClosed += delegate { if (env.IsPractice) Fs.DeleteForever(env.PracticeRoot, new List<string>()); };
        }

        void Page(string name, Control body)
        {
            TabPage p = new TabPage(name);
            p.Font = Ui.Font(10.5f, false); p.BackColor = Ui.Paper; p.Controls.Add(body);
            Tabs.TabPages.Add(p);
        }

        // ① 떼어 내기
        Control GatePage()
        {
            outside = Ui.List(false, "지금 이어져 있는 것", 380, "떼는 방법", 580);
            gate = Ui.Label("", 12, true, Ui.Red);
            string[] say = { "다음 선생님께 넘길 업무 자료는 이미 넘겼어요", "인증서와 필요한 쪽지·파일은 다른 곳에 옮겨 두었어요", "구글 드라이브에 올라가는 중인 파일이 없어요" };
            promises = say.Select(delegate(string s)
            {
                CheckBox c = new CheckBox(); c.Text = s; c.AutoSize = true; c.Margin = new Padding(0, 3, 0, 3);
                c.CheckedChanged += delegate { ShowGate(); };
                return c;
            }).ToArray();
            FlowLayoutPanel checks = Ui.Row(promises); checks.FlowDirection = FlowDirection.TopDown;
            List<Control> buttons = new List<Control>();
            buttons.Add(Ui.Button("다시 확인", Ui.Blue, delegate { Recheck(); Rescan(); }));
            if (env.IsPractice) buttons.Add(Ui.Button("연습: 모두 뗀 것으로 하기", Ui.Paper, delegate { fake.Clear(); Recheck(); }));
            return Ui.Stack(2,
                Ui.Label("바깥 저장소를 모두 떼어 주세요", 15, true, Ui.Ink),
                Ui.Label("구글 드라이브, 원드라이브, USB, 외장 디스크, 네트워크 드라이브가 하나라도 이어져 있으면 정리를 시작하지 않아요.\n이 프로그램은 떼는 일을 대신 하지 않고, 떼어졌는지 확인만 해요.", 10.5f, false, Ui.Soft),
                outside, Ui.Row(buttons.ToArray()), checks, gate);
        }

        void Recheck()
        {
            attached = env.FindAttached();
            outside.Items.Clear();
            foreach (Attached a in attached) outside.Items.Add(new ListViewItem(new[] { a.Name, a.HowTo }));
            if (attached.Count == 0) outside.Items.Add(new ListViewItem(new[] { "이어진 것이 없어요", "" }));
            ShowGate();
        }

        bool Ready { get { return attached.Count == 0 && promises.All(delegate(CheckBox c) { return c.Checked; }); } }

        void ShowGate()
        {
            gate.ForeColor = Ready ? Ui.Green : Ui.Red;
            gate.Text = attached.Count > 0 ? attached.Count + "가지를 더 떼어야 시작할 수 있어요."
                : Ready ? "준비가 끝났어요. 「② 골라서 모으기」로 가세요." : "모두 떼어졌어요. 위의 세 가지를 확인하고 표시해 주세요.";
            ShowSum();
        }

        // ② 골라서 모으기
        Control PickPage()
        {
            picks = Ui.List(true, "모을 것", 370, "크기", 90, "파일 수", 80, "알아 둘 점", 430);
            picks.ItemChecked += delegate(object o, ItemCheckedEventArgs a)
            {
                Target t = a.Item.Tag as Target;
                if (t != null && t.Blocked != null && a.Item.Checked) { a.Item.Checked = false; return; }
                ShowSum();
            };
            picks.ItemActivate += delegate { ShowInside(); };
            kept = Ui.List(false, "일부러 남긴 것 (드라이브 폴더 따위)", 970); kept.Height = 110; kept.Dock = DockStyle.Fill;
            sum = Ui.Label("", 11, true, Ui.Ink); sum.Margin = new Padding(0, 9, 12, 0);
            busy = Ui.Label("찾는 중이에요…", 10.5f, false, Ui.Soft);
            gather = Ui.Button("한 폴더로 모으기", Ui.Blue, delegate { Gather(); });
            return Ui.Stack(2,
                Ui.Row(Ui.Button("추천대로 고르기", Ui.Paper, delegate { CheckAll(true); }), Ui.Button("모두 풀기", Ui.Paper, delegate { CheckAll(false); }),
                    Ui.Button("안에 든 것 보기", Ui.Paper, delegate { ShowInside(); }), Ui.Button("다른 폴더 더하기", Ui.Paper, delegate { AddFolder(); }),
                    Ui.Button("다시 찾기", Ui.Paper, delegate { Rescan(); })),
                busy, picks, kept, Ui.Row(gather, sum));
        }

        void Rescan()
        {
            if (scanner.IsBusy || worker.IsBusy) return;
            busy.Text = "찾는 중이에요… 파일이 많으면 몇 분 걸려요."; picks.Items.Clear(); kept.Items.Clear(); targets.Clear(); ShowSum();
            scanner.RunWorkerAsync();
        }

        void Scanned(object o, RunWorkerCompletedEventArgs a)
        {
            if (a.Error != null) { busy.Text = "찾다가 멈췄어요: " + a.Error.Message; return; }
            ScanResult r = (ScanResult)a.Result;
            targets = r.Targets;
            picks.BeginUpdate(); picks.Items.Clear(); picks.Groups.Clear();
            foreach (IGrouping<string, Target> g in targets.GroupBy(delegate(Target t) { return t.Group; }))
            {
                ListViewGroup head = new ListViewGroup(g.Key); picks.Groups.Add(head);
                foreach (Target t in g)
                {
                    ListViewItem i = new ListViewItem(new[] { t.Title, Fs.Pretty(t.Size), t.Files.ToString("#,0"), t.Blocked ?? t.Note }, head);
                    i.Tag = t; i.ToolTipText = t.Blocked ?? t.Note;
                    if (t.Blocked != null) i.ForeColor = Ui.Red;
                    picks.Items.Add(i);
                }
            }
            picks.EndUpdate();
            foreach (string s in r.Skipped) kept.Items.Add(s);
            if (r.Skipped.Count == 0) kept.Items.Add("없어요");
            busy.Text = "모두 " + targets.Count + "가지를 찾았어요. 두 번 누르면 안에 든 것이 보여요. 빨간 줄은 지금 고를 수 없어요.";
            ShowSum();
        }

        // 윈도우는 목록 창을 처음 만드는 동안에도 「표시됨」 신호를 보내요. 그때는 줄이 아직 비어(null) 있을 수 있어요.
        List<Target> Chosen()
        {
            return picks.Items.Cast<ListViewItem>().Where(delegate(ListViewItem i) { return i != null && i.Checked && i.Tag is Target; }).Select(delegate(ListViewItem i) { return (Target)i.Tag; }).ToList();
        }

        void ShowSum()
        {
            if (sum == null) return;
            List<Target> c = Chosen();
            sum.Text = c.Count + "가지 · " + Fs.Pretty(c.Sum(delegate(Target t) { return t.Size; }));
            bool can = env.IsPractice || Build.AllowRealClean;
            if (!can) sum.Text += "   시험판이라 모으기는 연습 모드에서만 돼요.";
            else if (!Ready) sum.Text += "   먼저 「① 떼어 내기」를 마쳐 주세요.";
            gather.Enabled = can && Ready && c.Count > 0 && !worker.IsBusy;
        }

        public void CheckAll(bool on)
        {
            foreach (ListViewItem i in picks.Items) { Target t = (Target)i.Tag; i.Checked = on && t.Recommended && t.Blocked == null; }
        }

        void ShowInside()
        {
            if (picks.SelectedItems.Count == 0) { MessageBox.Show(this, "목록에서 한 줄을 먼저 골라 주세요.", Text); return; }
            Target t = (Target)picks.SelectedItems[0].Tag;
            using (Form f = new Form())
            {
                f.Text = t.Title; f.Font = Font; f.ClientSize = new Size(760, 460); f.StartPosition = FormStartPosition.CenterParent;
                TextBox b = new TextBox(); b.Multiline = true; b.ReadOnly = true; b.ScrollBars = ScrollBars.Both; b.WordWrap = false; b.Dock = DockStyle.Fill;
                b.Text = string.Join("\r\n", t.Paths.ToArray()); b.Select(0, 0);
                f.Controls.Add(b); f.ShowDialog(this);
            }
        }

        void AddFolder()
        {
            using (FolderBrowserDialog d = new FolderBrowserDialog())
            {
                d.Description = "함께 모을 폴더를 골라 주세요"; d.ShowNewFolderButton = false;
                if (d.ShowDialog(this) != DialogResult.OK) return;
                string no = Guard.WhyNotCustom(env, d.SelectedPath);
                if (no != null) { MessageBox.Show(this, "이 폴더는 더할 수 없어요.\n" + no, Text); return; }
                if (!custom.Contains(d.SelectedPath)) custom.Add(d.SelectedPath);
                Rescan();
            }
        }

        void Gather()
        {
            Recheck();
            if (!Ready) { Tabs.SelectedIndex = 0; return; }
            List<Target> c = Chosen();
            if (!Ask(c.Count + "가지를 모음 폴더로 옮길까요?\n\n아직 지우지는 않아요. 「③ 옮기기·지우기」에서 되돌릴 수 있어요.")) return;
            Work(delegate { return vault.Move(c, null); }, delegate(object o)
            {
                MoveResult r = (MoveResult)o;
                Report(r.Moved + "개를 모았어요.", r);
                Rescan(); FillBoxes(); Tabs.SelectedIndex = 2;
            });
        }

        bool Ask(string q) { return MessageBox.Show(this, q, Text, MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) == DialogResult.Yes; }

        void Report(string head, MoveResult r)
        {
            string s = r.Stopped != null ? "멈췄어요: " + r.Stopped + "\n" + head : head;
            if (r.Failed.Count > 0) s += "\n\n못 한 것 " + r.Failed.Count + "개\n" + string.Join("\n", r.Failed.Take(12).ToArray());
            MessageBox.Show(this, s, Text, MessageBoxButtons.OK, r.Failed.Count > 0 || r.Stopped != null ? MessageBoxIcon.Warning : MessageBoxIcon.Information);
        }

        void Work(Func<object> job, Action<object> done)
        {
            if (worker.IsBusy || scanner.IsBusy) { MessageBox.Show(this, "아직 다른 일을 하고 있어요. 잠시 뒤에 눌러 주세요.", Text); return; }
            RunWorkerCompletedEventHandler h = null;
            h = delegate(object o, RunWorkerCompletedEventArgs a)
            {
                worker.RunWorkerCompleted -= h; UseWaitCursor = false; Tabs.Enabled = true;
                if (a.Error != null) MessageBox.Show(this, "하다가 멈췄어요: " + a.Error.Message, Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
                else done(a.Result);
                ShowSum();
            };
            worker.RunWorkerCompleted += h; UseWaitCursor = true; Tabs.Enabled = false;
            worker.RunWorkerAsync(job);
        }

        // ③ 옮기기·지우기
        Control BoxPage()
        {
            boxes = Ui.List(false, "모음 폴더", 640, "크기", 110, "파일 수", 100);
            boxes.MultiSelect = false;
            return Ui.Stack(2,
                Ui.Label("모아 둔 폴더를 어떻게 할까요?", 15, true, Ui.Ink),
                Ui.Label("복사할 때는 USB 를 다시 꽂아도 돼요. 인증서와 로그인 정보도 들어 있으니 다른 사람에게 주지 마세요.", 10.5f, false, Ui.Soft),
                boxes,
                Ui.Row(Ui.Button("폴더 열어 보기", Ui.Paper, delegate { string s = Box(); if (s != null) Process.Start(s); }),
                    Ui.Button("USB 등 다른 곳에 복사", Ui.Blue, delegate { CopyBox(); }),
                    Ui.Button("제자리로 되돌리기", Ui.Paper, delegate { RestoreBox(); }),
                    Ui.Button("완전히 지우기", Ui.Red, delegate { PurgeBox(); })),
                Ui.Label("완전히 지우면 휴지통에도 남지 않아 되돌릴 수 없어요. 전문 복구 프로그램까지 막아 주지는 못해요.", 10, false, Ui.Red));
        }

        void FillBoxes()
        {
            boxes.Items.Clear();
            foreach (string s in vault.Sessions())
            {
                long size = 0; int n = 0; Fs.Measure(s, ref size, ref n);
                ListViewItem i = new ListViewItem(new[] { s, Fs.Pretty(size), (n - 1).ToString("#,0") });
                i.Tag = s; boxes.Items.Add(i);
            }
            if (boxes.Items.Count > 0) boxes.Items[boxes.Items.Count - 1].Selected = true;
        }

        string Box()
        {
            if (boxes.SelectedItems.Count == 1) return (string)boxes.SelectedItems[0].Tag;
            MessageBox.Show(this, boxes.Items.Count == 0 ? "아직 모아 둔 것이 없어요." : "모음 폴더를 한 줄 골라 주세요.", Text);
            return null;
        }

        void CopyBox()
        {
            string s = Box(); if (s == null) return;
            using (FolderBrowserDialog d = new FolderBrowserDialog())
            {
                d.Description = "어디에 복사할까요? (USB, 외장 디스크 등)";
                if (d.ShowDialog(this) != DialogResult.OK) return;
                string to = d.SelectedPath;
                Work(delegate { return vault.CopyOut(s, to); }, delegate(object o)
                {
                    MoveResult r = (MoveResult)o;
                    Report(r.Failed.Count == 0 && r.Stopped == null ? "복사했고, 크기와 개수가 같은지 확인했어요.\n원래 모음 폴더는 그대로 있어요." : "복사가 다 되지 않았어요. 아직 지우지 마세요.", r);
                });
            }
        }

        void RestoreBox()
        {
            string s = Box(); if (s == null || !Ask("모두 원래 자리로 되돌릴까요?")) return;
            Work(delegate { return vault.Restore(s); }, delegate(object o) { MoveResult r = (MoveResult)o; Report(r.Moved + "개를 되돌렸어요.", r); FillBoxes(); Rescan(); });
        }

        void PurgeBox()
        {
            string s = Box(); if (s == null) return;
            using (Form f = new Form())
            {
                f.Text = "완전히 지우기"; f.Font = Font; f.BackColor = Ui.Paper; f.ClientSize = new Size(520, 220); f.StartPosition = FormStartPosition.CenterParent;
                f.FormBorderStyle = FormBorderStyle.FixedDialog; f.MaximizeBox = f.MinimizeBox = false;
                TextBox t = new TextBox(); t.Width = 200;
                Button ok = Ui.Button("완전히 지우기", Ui.Red, delegate { f.DialogResult = DialogResult.OK; }); ok.Enabled = false;
                t.TextChanged += delegate { ok.Enabled = t.Text.Trim() == "지우기"; };
                f.Controls.Add(Ui.Stack(3, Ui.Label("되돌릴 수 없어요.", 14, true, Ui.Red), Ui.Label("정말 지우려면 아래 칸에 「지우기」라고 써 주세요.", 10.5f, false, Ui.Ink), t,
                    Ui.Row(ok, Ui.Button("그만두기", Ui.Paper, delegate { f.DialogResult = DialogResult.Cancel; }))));
                if (f.ShowDialog(this) != DialogResult.OK) return;
            }
            Work(delegate { return vault.Purge(s); }, delegate(object o)
            {
                List<string> bad = (List<string>)o;
                MessageBox.Show(this, bad.Count == 0 ? "완전히 지웠어요." : "지우지 못한 것이 " + bad.Count + "개 있어요.\n" + string.Join("\n", bad.Take(10).ToArray()), Text);
                FillBoxes();
            });
        }

        // ④ 프로그램
        Control AppPage()
        {
            apps = Ui.List(false, "프로그램", 380, "만든 곳", 220, "깐 날", 110, "표시", 250);
            return Ui.Stack(2,
                Ui.Label("내가 따로 깐 프로그램", 15, true, Ui.Ink),
                Ui.Label("한글·오피스·보안 프로그램은 「남겨요」로 표시했어요. 지우는 일은 윈도우의 「앱」 화면에서 하나씩 해요.\n목록은 이름으로 짐작한 것이라 틀릴 수 있어요. 모르는 프로그램은 정보 담당 선생님께 물어봐요.", 10.5f, false, Ui.Soft),
                apps, Ui.Row(Ui.Button("윈도우 「앱」 화면 열기", Ui.Blue, delegate { Process.Start("ms-settings:appsfeatures"); })));
        }

        void FillApps()
        {
            foreach (InstalledApp a in Apps.List(env))
            {
                ListViewItem i = new ListViewItem(new[] { a.Name, a.Publisher, a.Date, a.Keep != null ? "남겨요 · " + a.Keep : a.JustMe ? "내 계정에만 깐 것" : "살펴봐요" });
                i.ForeColor = a.Keep != null ? Ui.Soft : Ui.Ink;
                apps.Items.Add(i);
            }
        }

        // ⑤ 직접 할 일
        Control HandPage()
        {
            string[] todo = {
                "윈도우 설정 → 계정에서 내 이메일·학교 계정 연결 끊기",
                "한글·오피스에서 내 계정 로그아웃하기",
                "휴지통 비우기 (정리하기 전에 지운 파일이 남아 있어요)",
                "D: 드라이브에 따로 둔 자료가 있으면 「② 다른 폴더 더하기」로 더하기",
                "윈도우 비밀번호를 학교 규칙대로 바꾸거나 없애기",
                "이 컴퓨터에 다른 윈도우 사용자가 있으면, 그 사용자로 들어가 한 번 더 하기" };
            CheckedListBox l = new CheckedListBox(); l.Font = Ui.Font(11.5f, false); l.BorderStyle = BorderStyle.None; l.CheckOnClick = true; l.ItemHeight = 34;
            l.Items.AddRange(todo);
            return Ui.Stack(1, Ui.Label("프로그램이 대신 못 하는 일", 15, true, Ui.Ink), l);
        }

        // 시험에서 쓰는 지름길
        public bool Busy { get { return scanner.IsBusy || worker.IsBusy; } }
        public void PassGateForTest() { fake.Clear(); foreach (CheckBox c in promises) c.Checked = true; Recheck(); }
        public MoveResult GatherForTest() { MoveResult r = vault.Move(Chosen(), null); FillBoxes(); return r; }
    }
}
