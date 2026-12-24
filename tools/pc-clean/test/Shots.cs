// 새 화면을 윈도우에서 실제로 띄워 차례대로 눌러 보고 그림으로 남겨요.
// 연습 모드는 끝까지(모으기·되돌리기·복사·완전히 지우기) 해 보고, 진짜 컴퓨터는 정식판(REAL)이고 시험용 컴퓨터일 때만 해 봐요.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Threading;
using PcClean;

public static class Shots
{
    static string dir;
    static MainWindow w;
    static int bad = 0, good = 0;
    static readonly List<Action> script = new List<Action>();
    static readonly DateTime began = DateTime.Now;
    static readonly List<string> planted = new List<string>();

    static void Ok(bool c, string what) { if (c) good++; else { bad++; Console.WriteLine("실패: " + what); } }
    static void Snap(string name) { w.Snap(Path.Combine(dir, name + ".png")); Console.WriteLine((DateTime.Now - began).TotalSeconds.ToString("0.0") + "s " + name); }
    static void Do(Action a) { script.Add(a); }

    [STAThread]
    public static int Main(string[] a)
    {
        Console.OutputEncoding = System.Text.Encoding.UTF8;
        dir = Path.GetFullPath(a[0]); Directory.CreateDirectory(dir);
        string copyTo = Path.Combine(Path.GetTempPath(), "pcclean-usb-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(copyTo);
        bool ci = Environment.GetEnvironmentVariable("GITHUB_ACTIONS") == "true";
        Application app = new Application();
        app.ShutdownMode = ShutdownMode.OnExplicitShutdown;
        app.DispatcherUnhandledException += delegate(object o, DispatcherUnhandledExceptionEventArgs e)
        {
            Console.WriteLine("화면 오류: " + e.Exception); e.Handled = true; bad++; app.Shutdown();
        };

        Do(delegate { w = new MainWindow(); w.Show(); });
        Do(delegate { Snap("01-시작"); w.Choose(true); });
        Do(delegate { Ok(w.Page == 1 && !w.NextEnabled, "이어져 있으면 다음으로 못 간다"); Snap("02-떼어내기"); w.Detach(); });
        Do(delegate { Ok(!w.NextEnabled, "확인 표시 전에는 못 간다"); w.Promise(); });
        Do(delegate { Ok(w.NextEnabled, "준비되면 갈 수 있다"); Snap("03-준비끝"); w.PressNext(); });
        Do(delegate { Ok(w.Page == 2 && w.RowCount >= 10, "모을 것 목록: " + w.RowCount); Snap("04-골라서모으기"); w.PressNext(); });
        Do(delegate { Ok(w.SheetOpen, "모으기 전에 묻는다"); Snap("05-모을까요"); w.PressOk(); });
        Do(delegate { Ok(w.Page == 3 && w.SheetOpen && w.SheetText.Contains("모두 모았어요"), "모은 뒤 알림: " + w.SheetText); Snap("06-모았어요"); w.PressOk(); });
        Do(delegate { Ok(w.BoxPaths().Count == 1, "모음 폴더 하나"); Snap("07-옮기기지우기"); w.RestoreBox(w.BoxPaths()[0]); });
        Do(delegate { Ok(w.SheetOpen, "되돌리기 전에 묻는다"); w.PressOk(); });
        Do(delegate { Ok(w.BoxPaths().Count == 0 && w.SheetText.Contains("되돌렸어요"), "되돌림: " + w.SheetText); w.PressOk(); w.GoTo(2); });
        Do(delegate { Ok(w.RowCount >= 10, "되돌린 뒤 다시 찾음: " + w.RowCount); w.PressNext(); });
        Do(delegate { w.PressOk(); });
        Do(delegate { Ok(w.SheetText.Contains("모두 모았어요"), "두 번째 모으기: " + w.SheetText); w.PressOk(); });
        Do(delegate { w.CopyBox(w.BoxPaths()[0], copyTo); });
        Do(delegate { Ok(w.SheetText.Contains("복사했어요") && Directory.GetDirectories(copyTo).Length == 1, "복사: " + w.SheetText); Snap("08-복사했어요"); w.PressOk(); });
        Do(delegate { w.PurgeBox(w.BoxPaths()[0]); });
        Do(delegate { Snap("09-완전히지울까요"); w.PressOk(); });
        Do(delegate { Ok(w.SheetOpen && w.BoxPaths().Count == 1, "글자를 쓰기 전에는 지우지 않는다"); w.TypeInSheet("지우기"); });
        Do(delegate { Snap("10-지우기라고씀"); w.PressOk(); });
        Do(delegate { Ok(w.BoxPaths().Count == 0 && w.SheetText.Contains("완전히 지웠어요"), "지움: " + w.SheetText); w.PressOk(); });
        Do(delegate { Ok(Directory.GetFiles(copyTo, "*", SearchOption.AllDirectories).Length > 10, "복사본은 남는다"); Snap("11-비었어요"); w.GoTo(4); });
        Do(delegate { Snap("12-프로그램"); w.GoTo(5); });
        Do(delegate { w.TickTodos(); });
        Do(delegate { Snap("13-직접할일"); string root = w.TestEnv.PracticeRoot; w.Close(); Ok(!Directory.Exists(root), "닫으면 연습 폴더가 사라진다"); });

        // 진짜 컴퓨터
        Do(delegate
        {
            if (Build.AllowRealClean && ci)
            {
                // 시험용 컴퓨터의 진짜 바탕화면·문서에 시험 파일을 놓아요.
                Env real = Env.Real();
                foreach (string f in new[] { Path.Combine(real.Desktop, "화면시험", "활동지.hwp"), Path.Combine(real.Documents, "화면시험.xlsx") })
                { Directory.CreateDirectory(Path.GetDirectoryName(f)); File.WriteAllBytes(f, new byte[4096]); planted.Add(f); }
            }
            w = new MainWindow(); w.Show(); w.Choose(false);
        });
        Do(delegate { Ok(w.Page == 1, "내 컴퓨터로 들어감: " + (w.SheetOpen ? w.SheetText : "")); Snap("14-내컴퓨터-떼어내기"); w.Promise(); w.GoTo(2); });
        Do(delegate { Snap("15-내컴퓨터-골라서모으기"); Ok(w.NextEnabled == (Build.AllowRealClean && w.RowCount > 0), "살펴보기판은 모으기 단추가 꺼져 있다"); });
        if (Build.AllowRealClean && ci)
        {
            Do(delegate { w.PressNext(); });
            Do(delegate { w.PressOk(); });
            Do(delegate { Ok(w.Page == 3 && w.BoxPaths().Count == 1 && planted.All(f => !File.Exists(f)), "진짜로 모음: " + w.SheetText); Console.WriteLine(w.SheetText); Snap("16-내컴퓨터-모았어요"); w.PressOk(); });
            Do(delegate { w.RestoreBox(w.BoxPaths()[0]); });
            Do(delegate { w.PressOk(); });
            Do(delegate { Ok(w.BoxPaths().Count == 0 && planted.All(File.Exists), "진짜로 되돌림: " + w.SheetText); Console.WriteLine(w.SheetText); w.PressOk(); });
        }
        Do(delegate { w.Close(); });

        int i = 0, waited = 0;
        DispatcherTimer t = new DispatcherTimer();
        t.Interval = TimeSpan.FromMilliseconds(450);
        t.Tick += delegate
        {
            if (w != null && w.Busy && ++waited < 200) return;
            waited = 0;
            if (i >= script.Count) { t.Stop(); app.Shutdown(); return; }
            script[i++]();
        };
        t.Start();
        app.Run();
        Fs.DeleteForever(copyTo, new List<string>());
        Console.WriteLine("화면 시험 통과 " + good + " · 실패 " + bad);
        return bad == 0 ? 0 : 1;
    }
}
