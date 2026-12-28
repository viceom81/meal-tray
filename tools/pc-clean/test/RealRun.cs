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
            List<Target> pick = res.Targets.Where(t => (t.Recommended || t.IsCert) && t.Blocked == null).ToList();
            Ok(res.Targets.Where(t => t.IsCert).Count() >= 2 && res.Targets.Where(t => t.IsCert).All(t => !t.Recommended), "인증서는 처음에 꺼져 있다");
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
        Ok(File.Exists(J(session, "한글 문서", "회의록.hwpx")) && File.Exists(J(session, "GPKI 인증서", "시험", "시험_sig.cer")), "모음 폴더 안이 알아보기 쉽다");
        Ok(Scanner.Scan(e, null).Targets.SelectMany(t => t.Paths).All(x => !x.Contains("학기말정리_모음")), "모음 폴더는 다시 찾지 않는다");

        MoveResult back = v.Restore(session);
        foreach (string f in back.Failed) Console.WriteLine("  못 되돌림: " + f);
        Ok(back.Failed.Count == 0 && mine.All(File.Exists) && File.Exists(hidden) && v.Sessions().Count == 0, "모두 제자리로 되돌린다");
        Ok((File.GetAttributes(hidden) & FileAttributes.ReadOnly) != 0, "되돌린 파일의 속성이 그대로다");

        // 폴더 안의 파일이 열려 있어 통째로 못 옮길 때: 폴더는 남기고 안에 든 것을 하나씩 옮겨요.
        string busy = J(e.Documents, "받은 파일 시험-" + Guid.NewGuid().ToString("N").Substring(0, 6));
        string inA = J(busy, "Received Files", "하나.hwp"), inB = J(busy, "Received Files", "둘.pdf"), inC = J(busy, "Received Files", "열림.xlsx");
        Directory.CreateDirectory(J(busy, "Received Files")); Put(inA); Put(inB); Put(inC);
        Target bt = new Target(); bt.Id = "busy"; bt.Title = "받은 파일 시험"; bt.Folder = "받은 파일 시험"; bt.Paths.Add(busy);
        MoveResult bm;
        using (FileStream hold2 = new FileStream(inC, FileMode.Open, FileAccess.Read, FileShare.Read))
            bm = v.Move(new[] { bt }, null);
        Ok(!File.Exists(inA) && !File.Exists(inB) && File.Exists(inC) && bm.Moved == 2 && bm.Failed.Count == 1, "쓰이는 폴더는 안에 든 것을 하나씩 모은다: 옮김 " + bm.Moved + " 못 함 " + string.Join(" / ", bm.Failed.ToArray()));
        MoveResult bb = v.Restore(v.Sessions()[0]);
        Ok(bb.Failed.Count == 0 && File.Exists(inA) && File.Exists(inB) && v.Sessions().Count == 0 && !Directory.Exists(busy + " (되돌림 1)"), "하나씩 모은 것도 제자리로 돌아온다");
        Directory.Delete(busy, true);

        // 기능을 하나씩 따로 돌리기: 바탕화면만 모으면 문서는 그대로예요. 모을 폴더도 바꿔 봐요.
        File.Delete(locked);
        string box = J(e.Home, "정리함-" + Guid.NewGuid().ToString("N").Substring(0, 6)); Directory.CreateDirectory(box);
        Ok(e.SetVault(J(e.Home, "내 드라이브"), false) != null && e.SetVault(e.Windows, false) != null, "모을 수 없는 폴더는 거절한다");
        Ok(e.SetVault(box, false) == null, "모을 폴더를 바꾼다: " + e.SetVault(box, false));
        res = Scanner.Scan(e, null);
        MoveResult one = v.Move(res.Targets.Where(t => t.Id == "desktop"), null);
        Ok(one.Failed.Count == 0 && !File.Exists(J(e.Desktop, "회의록.hwpx")) && File.Exists(J(e.Documents, "평가 계획.xlsx")), "바탕화면만 모은다: " + string.Join(" / ", one.Failed.ToArray()));
        Ok(v.Sessions().Count == 1 && Fs.IsUnder(v.Sessions()[0], box) && File.Exists(J(v.Sessions()[0], "한글 문서", "회의록.hwpx")), "바꾼 폴더에 모인다");
        // 다시 찾아서 남은 것을 묶음으로
        res = Scanner.Scan(e, null);
        Ok(res.Targets.All(t => t.Id != "desktop" || t.Paths.All(x => !x.Contains("회의록"))) && res.Targets.SelectMany(t => t.Paths).All(x => !Fs.IsUnder(x, box) && !Fs.IsUnder(box, x)), "다시 찾으면 모은 것과 모음 폴더는 안 나온다");
        System.Threading.Thread.Sleep(50);
        MoveResult m2 = v.Move(res.Targets.Where(t => (t.Recommended || t.IsCert) && t.Blocked == null), null);
        foreach (string f in m2.Failed) Console.WriteLine("  못 함: " + f);
        Ok(m2.Failed.Count == 0 && mine.All(f => !File.Exists(f)) && v.Sessions().Count == 2, "남은 것을 묶음으로 모은다: 모음 " + v.Sessions().Count);
        Ok(stay.All(File.Exists) && File.Exists(J(target, "소중.txt")) && Directory.Exists(e.Windows) && Directory.Exists(e.Desktop), "남길 것은 남는다");
        foreach (string sdir in v.Sessions())
        {
            MoveResult rb = v.Restore(sdir);
            foreach (string f in rb.Failed) Console.WriteLine("  못 되돌림: " + f);
            Ok(rb.Failed.Count == 0, "되돌린다");
        }
        Ok(mine.All(File.Exists) && v.Sessions().Count == 0, "모두 제자리로 돌아온다");
        e.SetVault(null, false);

        // 원드라이브 로그아웃: 시험용 컴퓨터에 가짜 계정 기록을 만들어 놓고 해 봐요.
        string odDir = J(e.Home, "OneDriveTest-" + Guid.NewGuid().ToString("N").Substring(0, 6));
        Put(J(odDir, "Desktop", "구름 파일.hwp")); Put(J(e.OneDriveSettings, "Personal", "global.ini"));
        using (Microsoft.Win32.RegistryKey k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(Env.OneDriveKey + @"\Personal"))
        { k.SetValue("UserEmail", "test@example.com"); k.SetValue("UserFolder", odDir); }
        e.RefreshCloud();
        Ok(e.CloudLive && e.FindAttached().Any(a => a.Kind == "onedrive"), "원드라이브 로그인을 알아본다");
        MoveResult od = v.SignOutOneDrive();
        foreach (string f in od.Failed) Console.WriteLine("  원드라이브 못 함: " + f);
        Ok(od.Failed.Count == 0 && !e.CloudLive && e.FindAttached().All(a => a.Kind != "onedrive") && Microsoft.Win32.Registry.CurrentUser.OpenSubKey(Env.OneDriveKey) == null, "원드라이브를 로그아웃한다");
        string odSession = v.Sessions().FirstOrDefault(x => Directory.Exists(J(x, Vault.OneSlot)));
        Ok(odSession != null && new FileInfo(J(odSession, Vault.OneSlot, "원드라이브 계정 기록.reg")).Length > 50 && File.Exists(J(odSession, Vault.OneSlot, "settings", "Personal", "global.ini")), "계정 기록과 설정은 모음 폴더에 남는다");
        Target cloudy = new Target(); cloudy.Id = "x"; cloudy.Title = "x"; cloudy.Personal = true; cloudy.Paths.Add(J(odDir, "Desktop", "구름 파일.hwp"));
        MoveResult cm = v.Move(new[] { cloudy }, null);
        Ok(cm.Moved == 0 && File.Exists(J(odDir, "Desktop", "구름 파일.hwp")), "로그아웃한 뒤에도 원드라이브 폴더 안은 모으지 않는다");
        if (odSession != null)
        {
            MoveResult ob = v.Restore(odSession);
            e.RefreshCloud();
            Ok(ob.Failed.Count == 0 && e.CloudLive && File.Exists(J(e.OneDriveSettings, "Personal", "global.ini")), "원드라이브 로그아웃을 되돌린다: " + string.Join(" / ", ob.Failed.ToArray()));
            Microsoft.Win32.Registry.CurrentUser.DeleteSubKeyTree(Env.OneDriveKey, false);
            Directory.Delete(J(e.OneDriveSettings, "Personal"), true);
        }
        if (File.Exists(e.OneDriveNote)) File.Delete(e.OneDriveNote);
        Directory.Delete(odDir, true);
        e.RefreshCloud();
        Ok(typeof(Vault).GetMethods().All(x => x.Name != "Purge" && x.Name != "CopyOut"), "지우는 기능이 없다");
        // 시험이 놓은 파일 치우기(시험 도구가 하는 일이에요. 프로그램에는 지우는 기능이 없어요.)
        foreach (string f in mine.Concat(new[] { hidden }))
            if (File.Exists(f)) { File.SetAttributes(f, FileAttributes.Normal); File.Delete(f); }

        Console.WriteLine("진짜 폴더 시험 통과 " + good + " · 실패 " + bad);
        return bad == 0 ? 0 : 1;
    }
}
