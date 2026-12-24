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
        Application.EnableVisualStyles();
        StartForm s = new StartForm(); s.Show(); Snap(s, "0-시작"); s.Close();
        MainForm f = new MainForm(true); f.Show(); Wait(f);
        Snap(f, "1-떼어내기");
        f.PassGateForTest(); Snap(f, "2-준비끝");
        f.Tabs.SelectedIndex = 1; f.CheckAll(true); Snap(f, "3-골라서모으기");
        MoveResult r = f.GatherForTest();
        f.Tabs.SelectedIndex = 2; Snap(f, "4-옮기기지우기");
        f.Tabs.SelectedIndex = 3; Snap(f, "5-프로그램");
        f.Tabs.SelectedIndex = 4; Snap(f, "6-직접할일");
        f.Close();
        MainForm g = new MainForm(false); g.Show(); Wait(g); g.Tabs.SelectedIndex = 1; Snap(g, "7-살펴보기"); g.Close();
        Console.WriteLine("moved " + r.Moved + " failed " + r.Failed.Count + " stopped " + (r.Stopped != null));
        return r.Moved > 10 && r.Failed.Count == 0 && r.Stopped == null ? 0 : 1;
    }
    static void Wait(MainForm f) { DateTime end = DateTime.Now.AddMinutes(3); do { Application.DoEvents(); System.Threading.Thread.Sleep(50); } while (f.Busy && DateTime.Now < end); Application.DoEvents(); }
    static void Snap(Form f, string name)
    {
        for (int i = 0; i < 10; i++) { Application.DoEvents(); System.Threading.Thread.Sleep(30); }
        using (Bitmap b = new Bitmap(f.Width, f.Height)) { f.DrawToBitmap(b, new Rectangle(Point.Empty, f.Size)); b.Save(Path.Combine(dir, name + ".png")); }
    }
}
