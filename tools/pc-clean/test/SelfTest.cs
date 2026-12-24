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
        Ok(!T(all, "links").Recommended, "바로가기는 추천하지 않는다");

        // 2. 모두 옮기면 비고, 남길 것은 남아요
        Vault v = new Vault(e);
        MoveResult r = v.Move(all, null);
        Ok(r.Stopped == null && r.Failed.Count == 0, "모두 옮긴다: " + r.Stopped + string.Join(" / ", r.Failed.ToArray()));
        Ok(Directory.GetFileSystemEntries(e.Desktop).Length == 2, "바탕화면에 desktop.ini 와 드라이브 폴더만 남는다");
        Ok(File.Exists(J(e.Home, "내 드라이브", "드라이브 원본.hwp")) && File.Exists(J(e.Desktop, "공유 드라이브 자료", "내 드라이브", "건드리면 안 돼요.hwp")), "일반 폴더처럼 보이는 드라이브는 남는다");
        Ok(res.Skipped.Count == 1, "남긴 까닭을 알려 준다");
        Ok(File.Exists(J(e.PracticeRoot, "GPKI", "gpkiapi.conf")), "GPKI 설정 파일은 남는다");
        Ok(File.Exists(J(e.LocalLow, "NPKI", "yessign", "ca.der")), "발급기관 파일은 남는다");
        Ok(File.Exists(J(e.Windows, "System32", "kernel.txt")) && File.Exists(J(e.ProgramFiles, "Hnc", "hwp.txt")), "윈도우·프로그램은 남는다");
        Ok(v.Sessions().Count == 1, "보관함이 하나 생긴다");
        Ok(File.Exists(J(v.Sessions()[0], "바탕화면", "회의록.hwpx")), "모음 폴더 안이 알아보기 쉽다");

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
        e = Fresh(b); v = new Vault(e);
        v.Move(Scanner.Scan(e, null).Targets, null);
        string outDir = J(b, "usb"); Directory.CreateDirectory(outDir);
        r = v.CopyOut(v.Sessions()[0], outDir);
        Ok(r.Failed.Count == 0 && r.Moved > 10 && File.Exists(J(r.Sessions[0], "문서", "평가 계획.xlsx")) && v.Sessions().Count == 1, "다른 곳에 복사한다");

        // 9. 완전히 지우기: 읽기 전용도 지우고, 보관함이 아닌 곳은 거절
        e = Fresh(b); v = new Vault(e);
        File.SetAttributes(J(e.Documents, "평가 계획.xlsx"), FileAttributes.ReadOnly);
        v.Move(Scanner.Scan(e, null).Targets, null);
        string s = v.Sessions()[0];
        Ok(v.Purge(s).Count == 0 && !Directory.Exists(s), "완전히 지운다");
        bool threw = false;
        try { v.Purge(e.Home); } catch (InvalidOperationException) { threw = true; }
        Ok(threw && Directory.Exists(e.Home), "보관함이 아니면 지우지 않는다");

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
        List<string> left = v.Purge(v.Sessions()[0]);
        Ok(left.Count == 0, "긴 주소 폴더도 지운다: " + left.Count);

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
