// 가짜 컴퓨터 폴더에서 끝까지 돌려 보는 시험. 진짜 파일은 건드리지 않아요.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using PcClean;

public static class SelfTest
{
    static int bad = 0, good = 0;
    static void Ok(bool c, string what) { if (c) good++; else { bad++; Console.WriteLine("실패: " + what); } }
    static string J(params string[] p) { return Path.Combine(p); }
    static string[] Snapshot(string root)
    {
        return Directory.GetFiles(root, "*", SearchOption.AllDirectories).OrderBy(x => x, StringComparer.Ordinal).ToArray();
    }
    static int seq = 0;
    static Env Fresh(string baseDir) { return PracticeKit.Create(J(baseDir, "c" + (seq++))); }
    static Target T(List<Target> l, string id) { return l.FirstOrDefault(t => t.Id == id); }

    public static int Main()
    {
        Console.OutputEncoding = System.Text.Encoding.UTF8;
        string b = J(Path.GetTempPath(), "pcclean-test-" + Guid.NewGuid().ToString("N"));
        try { Run(b); }
        finally { Fs.DeleteForever(b, new List<string>()); }
        Console.WriteLine("통과 " + good + " · 실패 " + bad);
        return bad == 0 ? 0 : 1;
    }

    static void Run(string b)
    {
        // 1. 찾기만으로는 아무것도 바뀌지 않아요
        Env e = Fresh(b);
        string[] before = Snapshot(e.PracticeRoot);
        ScanResult res = Scanner.Scan(e, null);
        List<Target> all = res.Targets;
        Ok(before.SequenceEqual(Snapshot(e.PracticeRoot)), "찾기는 파일을 바꾸지 않는다");
        foreach (string id in new[] { "gpki", "npki", "kakao", "cool", "desktop", "links", "documents", "downloads", "pictures", "chrome", "edge", "recent" })
            Ok(T(all, id) != null, id + " 를 찾는다");
        Ok(T(all, "gpki").Paths.Count == 2, "GPKI 는 인증서 파일만");
        Ok(T(all, "npki").Paths.Count == 1, "NPKI 는 USER 안쪽만");
        Ok(!T(all, "documents").Paths.Any(p => p.Contains("카카오톡") || p.Contains("CoolMessenger")), "메신저 폴더는 문서와 따로");
        Ok(all.Count(t => t.IsCert) == 3 && all.Where(t => t.IsCert).All(t => !t.Recommended && t.Note.Contains("로그인할 수 없어요")), "인증서는 처음에 꺼 두고 까닭을 알린다");
        Ok(T(all, "certs").Paths.Count == 1 && !T(all, "documents").Paths.Any(p => p.Contains("인증서")), "문서에 둔 인증서도 문서에 딸려 가지 않는다");
        Ok(T(all, "certs").Paths.All(Certs.Looks) && !Certs.Looks(J(e.Desktop, "발표.key")) && Certs.Looks("x/001가나다001_env.key") && Certs.Looks("a.pfx"), "따로 둔 인증서를 알아본다");
        Ok(Certs.Owner("x/001가나다002_sig.cer") == "가나다" && Certs.Owner("x/cn=라마바()0012345,ou=ABC,o=yessign,c=kr") == "라마바" && Certs.Owner("a.pfx") == "", "인증서 주인을 알아본다");
        Ok(Certs.Owners(new[] { "001가나다001_sig.cer", "001가나다001_sig.key", "002라마바001_env.cer" }) == "가나다, 라마바", "여러 사람 것이 섞여도 이름을 모두 보여 준다");
        Ok(!T(all, "links").Recommended, "바로가기는 추천하지 않는다");

        // 2. 모두 옮기면 비고, 남길 것은 남아요
        Vault v = new Vault(e);
        MoveResult r = v.Move(all, null);
        Ok(r.Stopped == null && r.Failed.Count == 0, "모두 옮긴다: " + r.Stopped + string.Join(" / ", r.Failed.ToArray()));
        Ok(Directory.GetFileSystemEntries(e.Desktop).Length == 2, "바탕화면에 desktop.ini 와 드라이브 폴더만 남는다");
        Ok(File.Exists(J(e.Home, "내 드라이브", "드라이브 원본.hwp")) && File.Exists(J(e.Desktop, "공유 드라이브 자료", "내 드라이브", "건드리면 안 돼요.hwp")), "일반 폴더처럼 보이는 드라이브는 남는다");
        Ok(res.Skipped.Count == 2 && res.Skipped.All(x => x.Contains("드라이브")), "남긴 까닭을 알려 준다: " + string.Join(" / ", res.Skipped.ToArray()));
        Ok(File.Exists(J(e.PracticeRoot, "GPKI", "gpkiapi.conf")), "GPKI 설정 파일은 남는다");
        Ok(File.Exists(J(e.LocalLow, "NPKI", "yessign", "ca.der")), "발급기관 파일은 남는다");
        Ok(File.Exists(J(e.Windows, "System32", "kernel.txt")) && File.Exists(J(e.ProgramFiles, "Hnc", "hwp.txt")), "윈도우·프로그램은 남는다");
        Ok(v.Sessions().Count == 1, "보관함이 하나 생긴다");
        Ok(File.Exists(J(v.Sessions()[0], "한글 문서", "회의록.hwpx")), "모음 폴더 안이 알아보기 쉽다");
        Ok(Kinds.Of("a.HWP") == "한글 문서" && Kinds.Of("b.xlsm") == "엑셀" && Kinds.Of("c.mp4") == "동영상" && Kinds.Of("d") == Kinds.Other && Kinds.Of("e.gs") == Kinds.Other, "파일 종류를 알아본다");
        Ok(Directory.Exists(J(v.Sessions()[0], Kinds.FolderSlot)) || !Directory.GetDirectories(v.Sessions()[0]).Any(d => Path.GetFileName(d) == "바탕화면"), "내 파일은 종류별 폴더로 모인다");

        // 3. 되돌리면 처음과 똑같아요
        MoveResult back = v.Restore(v.Sessions()[0]);
        Ok(back.Failed.Count == 0 && before.SequenceEqual(Snapshot(e.PracticeRoot)), "모두 되돌린다");

        // 4. 같은 이름이 있으면 덮어쓰지 않아요
        e = Fresh(b); v = new Vault(e);
        v.Move(Scanner.Scan(e, null).Targets, null);
        string memo = J(e.Desktop, "회의록.hwpx");
        File.WriteAllText(memo, "새 파일");
        v.Restore(v.Sessions()[0]);
        Ok(File.ReadAllText(memo) == "새 파일" && File.Exists(J(e.Desktop, "회의록 (되돌림 1).hwpx")), "되돌릴 때 덮어쓰지 않는다");

        // 5. 바깥 저장소가 하나라도 붙어 있으면 아무것도 옮기지 않아요
        e = Fresh(b); v = new Vault(e);
        all = Scanner.Scan(e, null).Targets;
        before = Snapshot(e.PracticeRoot);
        List<Attached> usb = new List<Attached>(); usb.Add(new Attached("E: USB", "뽑아요"));
        e.FindAttached = () => usb;
        r = v.Move(all, null);
        Ok(r.Stopped != null && r.Moved == 0 && before.SequenceEqual(Snapshot(e.PracticeRoot)), "USB 가 꽂혀 있으면 시작하지 않는다");
        int calls = 0;
        e.FindAttached = () => ++calls > 2 ? usb : new List<Attached>();
        r = v.Move(all, null);
        Ok(r.Stopped != null && v.Sessions().Count == 1, "도중에 꽂으면 멈춘다");
        v.Restore(v.Sessions()[0]);
        Ok(before.SequenceEqual(Snapshot(e.PracticeRoot)), "멈춘 뒤에도 되돌릴 수 있다");
        e.IsRunning = n => n == "GoogleDriveFS";
        Ok(Outside.Find(e).Count > 0, "켜진 드라이브를 알아챈다");
        e.IsRunning = n => false;
        Directory.CreateDirectory(J(e.Local, "Google", "DriveFS", "123456789012345678901"));
        Ok(Outside.Find(e).Count > 0, "남은 드라이브 로그인을 알아챈다");

        // 5-2. 드라이브 설정 기록에 적힌 폴더는 통째로 남겨요
        e = Fresh(b);
        string pref = J(e.Local, "Google", "DriveFS", "root_preference_sqlite.db");
        Directory.CreateDirectory(Path.GetDirectoryName(pref));
        Func<string, string> rel = p => p.Substring(Path.GetPathRoot(p).Length);
        File.WriteAllText(pref, "SQLite\u0001" + rel(e.Documents) + "\u0002x");
        res = Scanner.Scan(e, null);
        Ok(T(res.Targets, "documents") == null && T(res.Targets, "desktop") != null, "드라이브와 이어진 문서 폴더만 남긴다");
        Ok(!T(res.Targets, "kakao").Paths.Any(p => p.StartsWith(e.Documents)), "이어진 문서 안의 카톡 파일도 남긴다");
        File.WriteAllText(pref, rel(J(e.Desktop, "1학기 수업자료", "안쪽")) + "\u0001");
        res = Scanner.Scan(e, null);
        Ok(!T(res.Targets, "desktop").Paths.Any(p => p.Contains("1학기")) && T(res.Targets, "desktop").Paths.Count == 1, "안쪽이 이어진 폴더를 남긴다");
        File.Delete(pref);
        Directory.CreateDirectory(J(e.Pictures, ".tmp.drivedownload"));
        Ok(T(Scanner.Scan(e, null).Targets, "pictures") == null, "드라이브 임시 폴더 표시를 알아챈다");
        e.IsExternal = p => p.StartsWith(e.Downloads);
        Ok(T(Scanner.Scan(e, null).Targets, "downloads") == null, "바깥 디스크에 있는 폴더는 남긴다");

        // 6. 원드라이브와 이어진 바탕화면은 막아요 · 켜진 카톡도 막아요
        e = Fresh(b);
        e.CloudRoots.Add(e.Desktop);
        Ok(T(Scanner.Scan(e, null).Targets, "desktop").Blocked != null, "원드라이브 폴더를 막는다");
        e.IsRunning = n => n == "KakaoTalk";
        Ok(T(Scanner.Scan(e, null).Targets, "kakao").Blocked != null, "켜진 카톡을 막는다");

        // 7. 위험한 길은 모두 거절해요
        e = Fresh(b);
        string sep = Path.DirectorySeparatorChar.ToString();
        foreach (string p in new[] { Path.GetPathRoot(b), e.PracticeRoot, e.Home, e.Home + sep, e.Desktop, J(e.Home, "AppData"), e.Local, e.Windows, J(e.Windows, "System32"),
            e.ProgramFiles, J(e.ProgramFiles, "Hnc"), J(e.PracticeRoot, "Users"), J(e.PracticeRoot, "GPKI"), J(e.Desktop, "..", "..", ".."), e.VaultHome,
            J(e.Home, "내 드라이브"), J(e.Home, "내 드라이브", "드라이브 원본.hwp"), J(e.Local, "Google", "DriveFS"), J(e.ProgramFiles, "NPKI"), J(e.ProgramFiles, "NPKI", "yessign"), J(e.ProgramFiles, "NPKI", "yessign", "USER"), J(e.ProgramFiles, "NPKI", "a", "b", "USER", "x"), @"\\server\share\x" })
            Ok(Guard.WhyNot(e, p) != null, "거절해야 한다: " + p);
        Ok(Guard.WhyNot(e, J(e.ProgramFiles, "NPKI", "yessign", "USER", "x")) == null, "프로그램 폴더의 개인 인증서는 된다");
        Ok(Guard.WhyNotCustom(e, J(e.Local, "Kakao")) != null, "AppData 는 직접 더할 수 없다");
        e.ExePath = J(e.Desktop, "1학기 수업자료", "정리.exe");
        Ok(!T(Scanner.Scan(e, null).Targets, "desktop").Paths.Any(p => p.Contains("1학기")), "이 프로그램이 든 폴더는 건너뛴다");
        Target evil = new Target(); evil.Id = "x"; evil.Title = "x"; evil.Paths.Add(e.Windows);
        r = new Vault(e).Move(new[] { evil }, null);
        Ok(r.Moved == 0 && Directory.Exists(e.Windows), "목록이 잘못돼도 윈도우는 못 옮긴다");

        // 8. 직접 더한 폴더
        string mine = J(e.PracticeRoot, "내자료"); Directory.CreateDirectory(mine); File.WriteAllText(J(mine, "a.txt"), "a");
        Ok(T(Scanner.Scan(e, new[] { mine }).Targets, "custom0") != null, "직접 더한 폴더를 찾는다");
        Ok(T(Scanner.Scan(e, new[] { e.Windows }).Targets, "custom0") == null, "윈도우 폴더는 더해도 빠진다");

        // 8-2. 다른 곳에 복사: 원래 것은 그대로
        // 8. 모을 폴더를 바꿀 수 있어요. 드라이브처럼 보이는 곳·모음 폴더 안쪽·없는 곳은 거절해요.
        e = Fresh(b); v = new Vault(e);
        string myBox = J(e.Home, "정리함"); Directory.CreateDirectory(myBox);
        Ok(e.SetVault(J(e.Home, "내 드라이브"), true) != null && e.SetVault(J(b, "없는곳"), true) != null && e.SetVault(e.Windows, true) != null, "모을 수 없는 폴더는 거절한다");
        Ok(e.SetVault(myBox, true) == null && e.VaultHome == J(myBox, Env.VaultName), "모을 폴더를 바꾼다: " + e.SetVault(myBox, true));
        r = v.Move(Scanner.Scan(e, null).Targets.Where(t => t.Id == "documents"), null);
        Ok(r.Failed.Count == 0 && v.Sessions().Count == 1 && File.Exists(J(v.Sessions()[0], "엑셀", "평가 계획.xlsx")) && Fs.IsUnder(v.Sessions()[0], myBox), "바꾼 폴더에 모은다");
        Ok(File.Exists(J(e.Desktop, "회의록.hwpx")), "고른 기능만 돌아간다(바탕화면은 그대로)");
        Ok(Scanner.Scan(e, null).Targets.SelectMany(t => t.Paths).All(x => !Fs.IsUnder(x, myBox) && !Fs.IsUnder(myBox, x)), "모음 폴더가 든 폴더는 다시 모으지 않는다");
        Env again = Env.Practice(e.PracticeRoot); again.LoadVault();
        Ok(again.VaultHome == e.VaultHome, "정한 폴더를 기억한다");
        Ok(e.SetVault(null, true) == null && e.VaultHome == e.DefaultVault && v.Sessions().Count == 1, "처음 자리로 돌려도 모아 둔 것을 찾는다: " + v.Sessions().Count);
        Ok(Scanner.Scan(e, null).Targets.SelectMany(t => t.Paths).All(x => !Fs.IsUnder(myBox, x)), "예전 모음 폴더도 다시 모으지 않는다");
        r = v.Restore(v.Sessions()[0]);
        Ok(r.Failed.Count == 0 && File.Exists(J(e.Documents, "평가 계획.xlsx")), "예전 자리의 것도 되돌린다");

        // 9. 다른 곳에 둔 것도 찾아요(꺼 둔 채로). 지우는 기능은 없어요.
        e = Fresh(b); v = new Vault(e);
        List<Target> found = Scanner.Scan(e, null).Targets;
        Target dd = found.FirstOrDefault(t => t.Id == "disk-D"), hh = found.FirstOrDefault(t => t.Id == "home");
        Ok(dd != null && dd.Paths.Count == 2 && !dd.Recommended && hh != null && hh.Paths.Count == 1 && !hh.Recommended, "다른 디스크와 사용자 폴더에 둔 것을 찾는다");
        Ok(typeof(Vault).GetMethods().All(m => m.Name != "Purge" && m.Name != "Delete" && m.Name != "CopyOut"), "지우는 기능이 없다");

        // 9-2. 구글 드라이브 로그아웃: 로그인 폴더를 모음 폴더로 옮기고, 이어졌던 폴더 기록은 따로 남겨요.
        e = Fresh(b); v = new Vault(e);
        string fs = J(e.Local, "Google", "DriveFS");
        string mirror = J(e.Home, "학교자료"); Directory.CreateDirectory(mirror); File.WriteAllText(J(mirror, "원본.hwp"), "1");
        File.WriteAllText(J(fs, "root_preference_sqlite.db"), "x" + mirror.Substring(Path.GetPathRoot(mirror).Length) + "\0y");
        Ok(DriveMarks.HasAccount(e), "드라이브 로그인이 남아 있는 것을 안다");
        r = v.SignOutDrive();
        Ok(r.Failed.Count == 0 && r.Moved == 1 && !Directory.Exists(fs) && !DriveMarks.HasAccount(e) && Directory.Exists(J(v.Sessions()[0], Vault.DriveSlot, "DriveFS")), "드라이브를 로그아웃한다: " + string.Join(" / ", r.Failed.ToArray()));
        found = Scanner.Scan(e, null).Targets;
        Ok(found.SelectMany(t => t.Paths).All(x => !Fs.IsUnder(x, mirror)) && File.Exists(J(mirror, "원본.hwp")), "로그아웃한 뒤에도 드라이브와 이어졌던 폴더는 남긴다");
        r = v.Restore(v.Sessions()[0]);
        Ok(r.Failed.Count == 0 && DriveMarks.HasAccount(e), "드라이브 로그아웃을 되돌린다");

        // 9-3. 켜져 있는 프로그램: 그냥은 막고, 닫으라고 하면 닫고 모아요. 브라우저에 로그인된 계정을 읽어요.
        e = Fresh(b); v = new Vault(e);
        bool chromeOn = true; int closed = 0;
        e.IsRunning = delegate(string n) { return chromeOn && n == "chrome"; };
        e.Close = delegate(string n) { if (n == "chrome") { chromeOn = false; closed++; } };
        Target ch = T(Scanner.Scan(e, null).Targets, "chrome");
        Ok(ch.Blocked != null && ch.Closable && ch.Note.Contains("teacher@practice.example"), "켜진 크롬과 로그인된 계정을 안다: " + ch.Note);
        r = v.Move(new[] { ch }, null);
        Ok(r.Moved == 0 && closed == 0 && Directory.Exists(J(e.Local, "Google", "Chrome", "User Data")), "말없이 닫지 않는다");
        r = v.Move(new[] { ch }, null, true);
        Ok(r.Failed.Count == 0 && closed == 1 && !Directory.Exists(J(e.Local, "Google", "Chrome", "User Data")), "닫고 나서 로그아웃 상태로 만든다");
        Ok(T(Scanner.Scan(e, null).Targets, "chrome") == null, "다시 찾으면 크롬 로그인은 없다");

        // 9-4. 프로그램 나누기: 기본 프로그램은 남기고, 개인 것은 지우기를 권하고, 모르는 것은 확인 필요
        Ok(Apps.WhyKeep("한컴오피스 2022", "") != null && Apps.WhyKeep("AhnLab V3 Internet Security", "") != null && Apps.WhyKeep("Samsung Printer Driver", "") != null && Apps.WhyKeep("Microsoft Edge", "") != null, "기본 프로그램은 남긴다");
        Ok(Apps.WhyKeep("카카오톡", "Kakao") == null && Apps.WhyRemove("카카오톡", false) != null && Apps.WhyRemove("Steam", false) != null && Apps.WhyRemove("어떤 도구", true) != null, "개인 프로그램은 지우기를 권한다");
        Ok(Apps.WhyKeep("처음 보는 프로그램", "모르는 회사") == null && Apps.WhyRemove("처음 보는 프로그램", false) == null, "모르는 것은 확인 필요로 둔다");
        List<InstalledApp> apps = Apps.List(e);
        Ok(apps.Count(x => x.Remove != null) == 2 && apps.Count(x => x.Keep != null) == 2 && apps.Count(x => x.Keep == null && x.Remove == null) == 1 && apps[0].Remove != null, "프로그램 목록을 세 가지로 나눈다");

        // 9-5. 떼지 않고도 모으기: 이어진 것이 있어도 모으되, 바깥 저장소와 드라이브 폴더는 끝까지 빠져요.
        e = Fresh(b); v = new Vault(e);
        string usbDir = J(e.Desktop, "USB처럼 보는 곳"); Directory.CreateDirectory(usbDir); File.WriteAllText(J(usbDir, "usb.hwp"), "1");
        e.IsExternal = delegate(string x) { return Fs.IsUnder(x, usbDir); };
        e.FindAttached = delegate { return new List<Attached> { new Attached("E: 바깥 저장소", "") }; };
        int ticks = 0;
        found = Scanner.Scan(e, null, delegate(string w, int n) { ticks++; }).Targets;
        Ok(ticks > 0 && found.SelectMany(t => t.Paths).All(x => !Fs.IsUnder(x, usbDir) && !x.Contains("드라이브")), "바깥 저장소와 드라이브 폴더는 찾지 않는다");
        r = v.Move(found, null);
        Ok(r.Stopped != null && r.Moved == 0, "따로 정하지 않으면 이어져 있을 때 멈춘다");
        e.SkipGate = true;
        r = v.Move(found, null);
        Ok(r.Stopped == null && r.Moved > 10 && File.Exists(J(usbDir, "usb.hwp")) && File.Exists(J(e.Home, "내 드라이브", "드라이브 원본.hwp")) && File.Exists(J(e.Desktop, "공유 드라이브 자료", "내 드라이브", "건드리면 안 돼요.hwp")), "떼지 않고 모아도 바깥 저장소와 드라이브 폴더는 그대로다");
        Target sneaky = new Target(); sneaky.Id = "x"; sneaky.Title = "x"; sneaky.Paths.Add(J(usbDir, "usb.hwp")); sneaky.Paths.Add(J(e.Home, "내 드라이브", "드라이브 원본.hwp"));
        r = v.Move(new[] { sneaky }, null);
        Ok(r.Moved == 0 && r.Failed.Count == 2, "목록이 잘못돼도 바깥 저장소와 드라이브 안은 못 옮긴다");
        // 모두 끄고 로그아웃
        e = Fresh(b); v = new Vault(e);
        HashSet<string> on = new HashSet<string> { "GoogleDriveFS", "OneDrive", "chrome", "KakaoTalk" };
        e.IsRunning = delegate(string n) { return on.Contains(n); };
        e.Close = delegate(string n) { on.Remove(n); };
        List<string> did = v.ForceDetach();
        Ok(on.Count == 0 && !DriveMarks.HasAccount(e) && e.SkipGate && did.Count == 4, "모두 끄고 로그아웃: " + string.Join(" / ", did.ToArray()));
        Ok(File.Exists(J(e.Desktop, "회의록.hwpx")), "끄기만 하고 파일은 그대로 둔다");
        bool threw = false;

        // 10. 연결 폴더 안쪽은 지우지 않아요
        string outside = J(b, "바깥"); Directory.CreateDirectory(outside); File.WriteAllText(J(outside, "소중.txt"), "1");
        string inner = J(b, "지울곳"); Directory.CreateDirectory(inner);
        if (MakeLink(J(inner, "연결"), outside))
        {
            long size = 0; int files = 0; Fs.Measure(inner, ref size, ref files);
            Ok(files == 0, "크기를 잴 때 연결을 따라가지 않는다");
            Fs.DeleteForever(inner, new List<string>());
            Ok(!Directory.Exists(inner) && File.Exists(J(outside, "소중.txt")), "연결 폴더 안쪽은 남는다");
        }
        else Console.WriteLine("건너뜀: 연결 폴더를 만들지 못함");

        // 11. 아주 긴 주소 (윈도우 260자 넘김)
        e = Fresh(b); v = new Vault(e);
        string deep = J(e.Documents, "긴폴더");
        string cur = deep;
        for (int i = 0; i < 6; i++) cur = J(cur, new string('가', 40));
        string lp = Path.DirectorySeparatorChar == '\\' ? @"\\?\" + cur : cur;
        Directory.CreateDirectory(lp); File.WriteAllText(J(lp, "끝.txt"), "1");
        r = v.Move(Scanner.Scan(e, null).Targets, null);
        Ok(!Directory.Exists(deep), "긴 주소 폴더도 옮긴다: " + string.Join(" / ", r.Failed.ToArray()));
        r = v.Restore(v.Sessions()[0]);
        Ok(r.Failed.Count == 0 && Directory.Exists(deep), "긴 주소 폴더도 되돌린다: " + string.Join(" / ", r.Failed.ToArray()));

        // 12. 시험판은 진짜 컴퓨터에서 옮기지 않아요
        Env real = Env.Real();
        if (!Build.AllowRealClean)
        {
            threw = false;
            try { new Vault(real).Move(new Target[0], null); } catch (InvalidOperationException) { threw = true; }
            Ok(threw, "시험판은 진짜 파일 옮기기를 거절한다");
        }
        List<Target> rl = Scanner.Scan(real, null).Targets;
        foreach (Attached a in real.FindAttached()) Console.WriteLine("붙어 있음: " + a.Name);
        Console.WriteLine("진짜 컴퓨터 찾기만: " + rl.Count + "가지, 프로그램 " + Apps.List(real).Count + "개");
        Ok(rl.SelectMany(t => t.Paths).All(p => Guard.WhyNot(real, p) == null), "진짜 목록에 위험한 길이 없다");

        // 12-2. 프로그램 이름은 똑같을 때만
        Ok(Env.NameMatches("msedge", "msedge") && !Env.NameMatches("msedgewebview2", "msedge") && Env.NameMatches("CoolMessenger64", "CoolMessenger*") && Env.NameMatches("CHROME", "chrome"), "프로그램 이름 맞추기");

        // 12-3. 원드라이브: 로그인된 폴더만 막아요
        e = Fresh(b);
        Ok(T(Scanner.Scan(e, null).Targets, "desktop").Blocked == null, "로그인 안 된 원드라이브는 막지 않는다");

        // 12-4. 옮기다 꺼져서 목록에만 적힌 줄이 있어도 되돌리기가 된다
        e = Fresh(b); v = new Vault(e);
        before = Snapshot(e.PracticeRoot);
        v.Move(Scanner.Scan(e, null).Targets, null);
        File.AppendAllText(J(v.Sessions()[0], "목록.tsv"), "desktop\t" + J(v.Sessions()[0], "바탕화면", "없는파일.txt") + "\t" + J(e.Desktop, "없는파일.txt") + "\r\n깨진 줄\r\n" + "x\t" + J(e.Windows, "System32") + "\t" + J(e.Desktop, "훔친것") + "\r\n");
        back = v.Restore(v.Sessions()[0]);
        Ok(back.Failed.Count == 0 && before.SequenceEqual(Snapshot(e.PracticeRoot)) && Directory.Exists(J(e.Windows, "System32")), "깨진 목록에도 안전하게 되돌린다");

        // 12-5. 같은 이름이 두 곳에서 와도 섞이지 않는다 (바탕화면과 더한 폴더)
        e = Fresh(b); v = new Vault(e);
        string m2 = J(e.PracticeRoot, "자료"); Directory.CreateDirectory(J(m2)); File.WriteAllText(J(m2, "a.txt"), "1");
        string m3 = J(e.PracticeRoot, "다른곳", "자료"); Directory.CreateDirectory(m3); File.WriteAllText(J(m3, "a.txt"), "2");
        before = Snapshot(e.PracticeRoot);
        r = v.Move(Scanner.Scan(e, new[] { m2, m3 }).Targets, null);
        Ok(r.Failed.Count == 0 && !Directory.Exists(m2) && !Directory.Exists(m3), "같은 이름 폴더 둘을 모은다");
        v.Restore(v.Sessions()[0]);
        Ok(before.SequenceEqual(Snapshot(e.PracticeRoot)) && File.ReadAllText(J(m3, "a.txt")) == "2", "같은 이름 폴더 둘을 제자리로 되돌린다");

        // 12-6. 두 번 모아도 모음 폴더가 따로 생긴다
        e = Fresh(b); v = new Vault(e);
        v.Move(Scanner.Scan(e, null).Targets.Where(t => t.Id == "desktop"), null);
        System.Threading.Thread.Sleep(5);
        v.Move(Scanner.Scan(e, null).Targets.Where(t => t.Id == "documents"), null);
        Ok(v.Sessions().Count == 2, "두 번 모으면 둘");
        Ok(Scanner.Scan(e, null).Targets.SelectMany(t => t.Paths).All(p => !p.Contains("학기말정리_모음")), "모음 폴더는 다시 찾지 않는다");

        // 13. 프로그램 분류
        Ok(Apps.WhyKeep("AhnLab V3 Internet Security", "") != null && Apps.WhyKeep("한컴오피스 2022", "") != null, "보안·한글은 남긴다");
        Ok(Apps.WhyKeep("CapCut", "Bytedance Pte. Ltd.") == null, "개인 프로그램은 고를 수 있다");
    }

    static bool MakeLink(string link, string target)
    {
        bool win = Path.DirectorySeparatorChar == '\\';
        var i = new System.Diagnostics.ProcessStartInfo(win ? "cmd.exe" : "/bin/ln",
            win ? "/c mklink /J \"" + link + "\" \"" + target + "\"" : "-s \"" + target + "\" \"" + link + "\"");
        i.UseShellExecute = false; i.CreateNoWindow = true; i.RedirectStandardOutput = true;
        using (var p = System.Diagnostics.Process.Start(i)) { p.WaitForExit(); return p.ExitCode == 0; }
    }
}
