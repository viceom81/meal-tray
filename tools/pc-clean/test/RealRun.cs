// 정식판(REAL)을 진짜 윈도우 사용자 폴더에서 끝까지 돌려 보는 시험.
// 진짜 파일을 옮기고 지우기 때문에 GitHub 의 시험용 컴퓨터에서만 돌아가요. 다른 곳에서는 바로 끝나요.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using PcClean;

public static class RealRun
{
    static int bad = 0, good = 0;
    static void Ok(bool c, string what) { if (c) good++; else { bad++; Console.WriteLine("실패: " + what); } }
    static string J(params string[] p) { return Path.Combine(p); }
    static void Put(string p) { Directory.CreateDirectory(Path.GetDirectoryName(p)); File.WriteAllBytes(p, new byte[2048]); }

    public static int Main(string[] args)
    {
        Console.OutputEncoding = System.Text.Encoding.UTF8;
        if (!Build.AllowRealClean || Environment.GetEnvironmentVariable("GITHUB_ACTIONS") != "true")
        {
            Console.WriteLine("시험용 컴퓨터가 아니라서 아무것도 하지 않아요.");
            return 2;
        }
        Env e = Env.Real();
        Vault v = new Vault(e);
        Console.WriteLine(Report.Describe(e));

        if (args.Length > 0 && args[0] == "--attached")
        {
            // 바깥 저장소가 붙어 있으면 한 개도 옮기지 않아야 해요.
            string f = J(e.Desktop, "붙어있을때.txt"); Put(f);
            List<Attached> on = e.FindAttached();
            foreach (Attached a in on) Console.WriteLine("붙어 있음: " + a.Name);
            Ok(on.Count >= int.Parse(args[1]), "바깥 저장소를 알아챈다: " + on.Count);
            MoveResult m = v.Move(Scanner.Scan(e, null).Targets, null);
            Ok(m.Stopped != null && m.Moved == 0 && File.Exists(f) && v.Sessions().Count == 0, "붙어 있으면 시작하지 않는다");
            foreach (string x in args.Skip(2))
                Ok(Guard.WhyNot(e, J(x, "어떤폴더")) != null && Guard.WhyNotCustom(e, x) != null, x + " 안은 더할 수도 옮길 수도 없다");
            File.Delete(f);
            Console.WriteLine("붙어 있을 때 통과 " + good + " · 실패 " + bad);
            return bad == 0 ? 0 : 1;
        }

        Ok(e.FindAttached().Count == 0, "처음에는 붙은 것이 없다: " + string.Join(", ", e.FindAttached().Select(a => a.Name).ToArray()));

        // 프로그램이 켜져 있는지 알아보기 (ping 을 다른 이름으로 켜서)
        string ping = J(Environment.SystemDirectory, "PING.EXE");
        string fakeKakao = J(Path.GetTempPath(), "KakaoTalk.exe");
        File.Copy(ping, fakeKakao, true);
        Process p1 = Process.Start(new ProcessStartInfo(ping, "-n 60 127.0.0.1") { UseShellExecute = false, CreateNoWindow = true });
        System.Threading.Thread.Sleep(500);
        Ok(e.IsRunning("PING") && e.IsRunning("ping") && !e.IsRunning("PIN") && e.IsRunning("PIN*") && !e.IsRunning("NoSuchApp"), "켜진 프로그램 알아보기");
        p1.Kill();

        // 진짜 폴더에 시험 파일 놓기
        string[] mine = {
            J(e.Desktop, "정리시험", "국어 활동지.hwp"), J(e.Desktop, "정리시험", "깊이", "더 깊이", "사진.jpg"), J(e.Desktop, "회의록.hwpx"),
            J(e.Documents, "평가 계획.xlsx"), J(e.Documents, "카카오톡 받은 파일", "묶음.zip"), J(e.Documents, "CoolMessenger Files", "Received Files", "공문.pdf"),
            J(e.Downloads, "설치파일.exe"), J(e.Pictures, "운동회.jpg"), J(e.Videos, "발표.mp4"), J(e.Music, "노래.mp3"),
            J(e.SystemRoot, "GPKI", "Certificate", "class2", "시험_sig.cer"), J(e.SystemRoot, "GPKI", "Certificate", "class2", "시험_sig.key"),
            J(e.LocalLow, "NPKI", "yessign", "USER", "cn=시험", "signCert.der"),
            J(e.Local, "Kakao", "KakaoTalk", "users", "chat.edb"), J(e.Local, "CoolMessenger", "Memo", "시험.udb") };
        string[] stay = {
            J(e.Desktop, "프로그램.lnk"), J(e.Desktop, "내 드라이브", "드라이브 원본.hwp"), J(e.Desktop, "자료", "공유 드라이브", "안쪽.hwp"),
            J(e.SystemRoot, "GPKI", "gpkiapi.conf"), J(e.LocalLow, "NPKI", "yessign", "ca.der") };
        foreach (string f in mine.Concat(stay)) Put(f);
        string hidden = J(e.Documents, "숨김 읽기전용.txt"); Put(hidden);
        File.SetAttributes(hidden, FileAttributes.Hidden | FileAttributes.ReadOnly);
        string locked = J(e.Desktop, "열려 있는 파일.txt"); Put(locked);
        string target = J(Path.GetTempPath(), "pcclean-target-" + Guid.NewGuid().ToString("N")); Put(J(target, "소중.txt"));
        string link = J(e.Desktop, "연결 폴더");
        Process.Start(new ProcessStartInfo("cmd.exe", "/c mklink /J \"" + link + "\" \"" + target + "\"") { UseShellExecute = false, CreateNoWindow = true }).WaitForExit();
        Ok(Directory.Exists(link), "연결 폴더를 만들었다");

        // 켜진 카톡은 막아요
        Process p2 = Process.Start(new ProcessStartInfo(fakeKakao, "-n 60 127.0.0.1") { UseShellExecute = false, CreateNoWindow = true });
        System.Threading.Thread.Sleep(500);
        ScanResult res = Scanner.Scan(e, null);
        Target kakao = res.Targets.First(t => t.Id == "kakao");
        Ok(kakao.Blocked != null, "켜진 카톡을 막는다");
        MoveResult km = v.Move(new[] { kakao }, null);
        Ok(km.Moved == 0 && File.Exists(mine[13]), "켜진 카톡의 파일은 옮기지 않는다");
        p2.Kill(); p2.WaitForExit();
        File.Delete(fakeKakao);

        using (FileStream hold = new FileStream(locked, FileMode.Open, FileAccess.Read, FileShare.Read))
        {
            res = Scanner.Scan(e, null);
            foreach (Target t in res.Targets) Console.WriteLine("  " + t.Id + "  " + t.Paths.Count + "개  " + Fs.Pretty(t.Size) + (t.Blocked != null ? "  막힘: " + t.Blocked : ""));
            foreach (string s in res.Skipped) Console.WriteLine("  남김: " + s);
            Ok(res.Skipped.Count(s => s.Contains("드라이브")) >= 2 && res.Skipped.Any(s => s.Contains("연결 폴더")), "드라이브 폴더와 연결 폴더를 남긴다고 알려 준다");
            List<Target> pick = res.Targets.Where(t => t.Recommended && t.Blocked == null).ToList();
            MoveResult m = v.Move(pick, null);
            foreach (string f in m.Failed) Console.WriteLine("  못 함: " + f);
            Ok(m.Stopped == null, "멈추지 않는다: " + m.Stopped);
            Ok(mine.All(f => !File.Exists(f)), "내 파일을 모두 모은다: " + string.Join(", ", mine.Where(File.Exists).ToArray()));
            Ok(!File.Exists(hidden), "숨김·읽기 전용 파일도 모은다");
            Ok(stay.All(File.Exists), "남길 것은 남는다: " + string.Join(", ", stay.Where(f => !File.Exists(f)).ToArray()));
            Ok(File.Exists(locked) && m.Failed.Any(f => f.Contains("열려 있는 파일")), "열려 있는 파일은 그대로 두고 알려 준다");
            Ok(Directory.Exists(link) && File.Exists(J(target, "소중.txt")), "연결 폴더와 그 안쪽은 그대로다");
            Ok(m.Failed.Count == 1, "못 한 것은 열려 있는 파일 하나뿐: " + m.Failed.Count);
        }
        Ok(v.Sessions().Count == 1, "모음 폴더 하나");
        string session = v.Sessions()[0];
        Ok(File.Exists(J(session, "바탕화면", "회의록.hwpx")) && File.Exists(J(session, "GPKI 인증서", "시험_sig.cer")), "모음 폴더 안이 알아보기 쉽다");
        Ok(Scanner.Scan(e, null).Targets.SelectMany(t => t.Paths).All(x => !x.Contains("학기말정리_모음")), "모음 폴더는 다시 찾지 않는다");

        MoveResult back = v.Restore(session);
        foreach (string f in back.Failed) Console.WriteLine("  못 되돌림: " + f);
        Ok(back.Failed.Count == 0 && mine.All(File.Exists) && File.Exists(hidden) && v.Sessions().Count == 0, "모두 제자리로 되돌린다");
        Ok((File.GetAttributes(hidden) & FileAttributes.ReadOnly) != 0, "되돌린 파일의 속성이 그대로다");

        // 다시 모아서 복사하고 완전히 지우기
        File.Delete(locked);
        res = Scanner.Scan(e, null);
        MoveResult m2 = v.Move(res.Targets.Where(t => t.Recommended && t.Blocked == null), null);
        foreach (string f in m2.Failed) Console.WriteLine("  못 함: " + f);
        Ok(m2.Failed.Count == 0 && mine.All(f => !File.Exists(f)), "두 번째 모으기");
        session = v.Sessions()[0];
        string usb = J(Path.GetTempPath(), "pcclean-usb-" + Guid.NewGuid().ToString("N")); Directory.CreateDirectory(usb);
        MoveResult c = v.CopyOut(session, usb);
        Ok(c.Failed.Count == 0 && File.Exists(J(c.Sessions[0], "문서", "평가 계획.xlsx")) && File.Exists(J(c.Sessions[0], "문서", "숨김 읽기전용.txt")), "다른 곳에 복사: " + string.Join(" / ", c.Failed.ToArray()));
        List<string> left = v.Purge(session);
        Ok(left.Count == 0 && !Directory.Exists(session) && v.Sessions().Count == 0, "완전히 지운다: " + string.Join(" / ", left.ToArray()));
        Ok(stay.All(File.Exists) && File.Exists(J(target, "소중.txt")) && Directory.Exists(e.Windows) && Directory.Exists(e.Desktop), "지운 뒤에도 남길 것은 남는다");
        Ok(Directory.GetFiles(c.Sessions[0], "*", SearchOption.AllDirectories).Length > 10, "복사본은 남는다");

        Console.WriteLine("진짜 폴더 시험 통과 " + good + " · 실패 " + bad);
        return bad == 0 ? 0 : 1;
    }
}
