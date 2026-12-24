// 화면을 그림으로 남기는 시험. 연습 모드만 끝까지 돌리고, 진짜 컴퓨터는 찾기만 해요.
using System;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using PcClean;

public static class Shots
{
    static string dir;
    [STAThread]
    public static int Main(string[] a)
    {
        dir = a[0]; Directory.CreateDirectory(dir);
        // 오류 창이 떠서 멈추지 않고, 오류를 기록에 남기고 끝나게 해요.
        Application.SetUnhandledExceptionMode(UnhandledExceptionMode.ThrowException);
        Application.EnableVisualStyles();
        // DoEvents 로 돌리는 동안에도 뒤에서 한 일이 화면 쪽으로 돌아오게 해요.
        WindowsFormsSynchronizationContext.AutoInstall = false;
        System.Threading.SynchronizationContext.SetSynchronizationContext(new WindowsFormsSynchronizationContext());
        StartForm s = new StartForm(); s.Show(); Snap(s, "0-시작"); s.Close();
        MainForm f = new MainForm(true); Log("made"); f.Show(); Log("shown"); Wait(f); Log(f.Busy ? "still busy" : "scanned");
        Snap(f, "1-떼어내기");
        f.PassGateForTest(); Snap(f, "2-준비끝");
        f.Tabs.SelectedIndex = 1; f.CheckAll(true); Snap(f, "3-골라서모으기");
        MoveResult r = f.GatherForTest();
        f.Tabs.SelectedIndex = 2; Snap(f, "4-옮기기지우기");
        f.Tabs.SelectedIndex = 3; Snap(f, "5-프로그램");
        f.Tabs.SelectedIndex = 4; Snap(f, "6-직접할일");
        f.Close();
        // 진짜 컴퓨터(찾기만)는 실제 프로그램처럼 Application.Run 으로 열어요.
        WindowsFormsSynchronizationContext.AutoInstall = true;
        System.Threading.SynchronizationContext.SetSynchronizationContext(null);
        MainForm g = new MainForm(false);
        Timer t = new Timer(); t.Interval = 500;
        int ticks = 0;
        t.Tick += delegate { if (g.Busy && ++ticks < 60) return; Log(g.Busy ? "still busy" : "scanned"); t.Stop(); g.Tabs.SelectedIndex = 1; Snap(g, "7-살펴보기"); g.Close(); };
        g.Load += delegate { t.Start(); };
        Application.Run(g);
        Console.WriteLine("moved " + r.Moved + " failed " + r.Failed.Count + " stopped " + (r.Stopped != null));
        return r.Moved > 10 && r.Failed.Count == 0 && r.Stopped == null ? 0 : 1;
    }
    static void Wait(MainForm f) { DateTime end = DateTime.Now.AddSeconds(40); do { Application.DoEvents(); System.Threading.Thread.Sleep(50); } while (f.Busy && DateTime.Now < end); Application.DoEvents(); }
    static readonly DateTime began = DateTime.Now;
    static void Log(string s) { Console.WriteLine((DateTime.Now - began).TotalSeconds.ToString("0.0") + "s " + s); }
    static void Snap(Form f, string name)
    {
        Log(name.Substring(0, 1));
        for (int i = 0; i < 10; i++) { Application.DoEvents(); System.Threading.Thread.Sleep(30); }
        f.TopMost = true; f.Location = new Point(0, 0); Application.DoEvents(); f.Refresh(); System.Threading.Thread.Sleep(150); Application.DoEvents();
        using (Bitmap b = new Bitmap(f.Width, f.Height))
        using (Graphics g = Graphics.FromImage(b)) { g.CopyFromScreen(f.Location, Point.Empty, f.Size); b.Save(Path.Combine(dir, name + ".png")); }
    }
}
