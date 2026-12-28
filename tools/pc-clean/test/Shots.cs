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
        bool ci = Environment.GetEnvironmentVariable("GITHUB_ACTIONS") == "true";
        Application app = new Application();
        app.ShutdownMode = ShutdownMode.OnExplicitShutdown;
        app.DispatcherUnhandledException += delegate(object o, DispatcherUnhandledExceptionEventArgs e)
        {
            Console.WriteLine("화면 오류: " + e.Exception); e.Handled = true; bad++; app.Shutdown();
        };

        Do(delegate { w = new MainWindow(); w.Show(); });
        Do(delegate { Snap("01-시작"); w.Choose(true); });
        Do(delegate { Ok(w.Page == 1 && !w.NextEnabled && w.AttachedHas("gdrive"), "확인 표시 전에는 다음으로 못 간다"); Snap("02-드라이브찾기"); w.ForceAll(); });
        Do(delegate { Ok(w.SheetOpen && w.SheetText.Contains("동기화"), "끄기 전에 올라가는 중인지 한 번 묻는다"); Snap("03-모두끄고로그아웃"); w.PressOk(); });
        Do(delegate { Ok(w.SheetText.Contains("모두 껐어요") && !w.AttachedHas("gdrive") && w.BoxPaths().Count == 1 && w.NextEnabled, "모두 끄고 로그아웃: " + w.SheetText); w.PressOk(); });
        Do(delegate { Ok(w.AttachedHas(""), "USB는 그대로 이어져 있다"); Snap("04-준비끝"); w.PressNext(); });
        Do(delegate { Ok(w.Page == 2 && w.RowCount >= 12 && w.HasRow("disk-D") && w.HasRow("home"), "찾은 것 목록: " + w.RowCount); Snap("05-찾은것"); Ok(!w.IsOn("gpki") && !w.IsOn("npki") && !w.IsOn("certs") && w.IsOn("documents"), "인증서만 꺼져 있다"); w.CheckRecommended(true); Ok(!w.IsOn("gpki"), "추천대로 켜도 인증서는 안 켜진다"); w.TurnOn("gpki"); });
        Do(delegate { Ok(w.SheetOpen && w.SheetText.Contains("로그인할 수 없어요"), "인증서를 켜면 알려 준다: " + w.SheetText); Snap("05b-인증서켜기"); w.PressOk(); w.DemoScan(true); });
        Do(delegate { Snap("05a-찾는중"); w.DemoScan(false); w.GatherOne("desktop"); });
        Do(delegate { Ok(w.SheetOpen, "모으기 전에 묻는다"); Snap("06-이것만모을까요"); w.PressOk(); });
        Do(delegate { Ok(w.Page == 2 && w.SheetText.Contains("모두 모았어요"), "하나만 모은 뒤에도 같은 화면: " + w.SheetText); w.PressOk(); });
        Do(delegate { Ok(!w.HasRow("desktop") && w.HasRow("documents") && w.Scans >= 2, "다시 찾으면 모은 것은 안 나온다"); Snap("07-다시찾음"); w.LogoutAll(); });
        Do(delegate { Ok(w.SheetOpen && w.SheetText.Contains("로그인"), "로그아웃 묶음: " + w.SheetText); w.PressOk(); });
        Do(delegate { Ok(w.SheetText.Contains("모두 모았어요"), "로그아웃만 한 번에: " + w.SheetText); w.PressOk(); });
        Do(delegate
        {
            Ok(!w.HasRow("chrome") && !w.HasRow("edge") && !w.HasRow("kakao") && !w.HasRow("cool") && w.HasRow("documents"), "브라우저·메신저만 로그아웃 상태가 된다");
            w.SetVault(Path.Combine(w.TestEnv.Home, "내 드라이브"));
        });
        Do(delegate { Ok(w.SheetOpen && w.SheetText.Contains("모을 수 없어요"), "드라이브 폴더에는 못 모은다: " + w.SheetText); w.PressOk(); string box = Path.Combine(w.TestEnv.Home, "정리함"); Directory.CreateDirectory(box); w.SetVault(box); });
        Do(delegate { Ok(w.TestEnv.VaultHome.Contains("정리함") && !w.SheetOpen, "모을 폴더를 바꾼다"); Snap("08-모을폴더바꿈"); w.GatherGroupOf("gpki"); });
        Do(delegate { Ok(w.SheetText.Contains("로그인할 수 없어요"), "인증서를 모으기 전에 알린다"); w.PressOk(); });
        Do(delegate { Ok(w.SheetText.Contains("모두 모았어요") && !w.HasRow("gpki") && !w.HasRow("npki"), "묶음만 모으기: " + w.SheetText); w.PressOk(); });
        Do(delegate { w.PressNext(); });
        Do(delegate { w.PressOk(); });
        Do(delegate { Ok(w.Page == 3 && w.SheetText.Contains("모두 모았어요"), "켜 둔 것 모두 모으기: " + w.SheetText); w.PressOk(); });
        Do(delegate { Ok(w.BoxPaths().Count == 5 && w.BoxPaths().Count(x => x.Contains("정리함")) == 2, "모음 폴더 다섯(처음 자리 셋, 바꾼 자리 둘): " + w.BoxPaths().Count); Snap("09-모아둔폴더"); w.RestoreBox(w.BoxPaths().First(x => x.Contains("정리함"))); });
        Do(delegate { Ok(w.SheetOpen, "되돌리기 전에 묻는다"); w.PressOk(); });
        Do(delegate { Ok(w.BoxPaths().Count == 4 && w.SheetText.Contains("되돌렸어요"), "되돌림: " + w.SheetText); w.PressOk(); w.GoTo(4); });
        Do(delegate { Ok(w.AppRowCount == 3, "지울 것과 확인할 것만 먼저 보인다: " + w.AppRowCount); Snap("10-프로그램"); w.ToggleKept(); });
        Do(delegate { Ok(w.AppRowCount == 5, "남기는 것도 볼 수 있다"); w.ToggleKept(); w.RemoveFirstApp(); });
        Do(delegate { Ok(w.SheetOpen && w.SheetText.Contains("연습"), "연습에서는 제거 창을 열지 않는다"); w.PressOk(); w.GoTo(5); });
        Do(delegate { w.TickTodos(); });
        Do(delegate { Snap("11-직접할일"); string root = w.TestEnv.PracticeRoot; w.Close(); Ok(!Directory.Exists(root), "닫으면 연습 폴더가 사라진다"); });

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
            Do(delegate { Ok(w.BoxPaths().Count == 0 && planted.All(File.Exists), "진짜로 되돌림: " + w.SheetText); Console.WriteLine(w.SheetText); w.PressOk(); foreach (string f in planted) File.Delete(f); });
        }
        Do(delegate { w.GoTo(4); });
        Do(delegate { Snap("17-내컴퓨터-프로그램"); w.Close(); });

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
        Console.WriteLine("화면 시험 통과 " + good + " · 실패 " + bad);
        return bad == 0 ? 0 : 1;
    }
}
