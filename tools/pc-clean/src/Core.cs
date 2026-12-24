// 학기말 정리 도우미 — 찾기·옮기기·되돌리기·완전히 지우기 (화면과 떨어진 알맹이)
// .NET Framework 4.x 에 들어 있는 csc 로 만들어요(C# 5 문법만 써요).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using Microsoft.Win32;

[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.7.2")]

namespace PcClean
{
    public static class Build
    {
        // 「살펴보기판」은 진짜 컴퓨터의 파일을 옮기거나 지우지 않아요(연습 모드에서만 끝까지 돌아가요).
        // 정식판은 build.cmd 가 /define:REAL 로 만들어요.
#if REAL
        public const string Version = "1.0";
        public const bool AllowRealClean = true;
#else
        public const string Version = "1.0 살펴보기판";
        public const bool AllowRealClean = false;
#endif
    }

    // 폴더가 어디 있는지 모아 둔 것. 연습 모드는 가짜 폴더를 가리켜요.
    public class Env
    {
        public bool IsPractice;
        public string PracticeRoot;
        public string Home, Desktop, Documents, Downloads, Pictures, Videos, Music;
        public string Local, LocalLow, Roaming, Windows, ProgramData, ProgramFiles, ProgramFilesX86, SystemRoot;
        public string ExePath;
        public List<string> CloudRoots = new List<string>();   // 로그인된 원드라이브 폴더
        public Action RefreshCloud = delegate { };
        public Func<string, bool> IsRunning = RealIsRunning;

        // 지금 붙어 있는 바깥 저장소(드라이브·USB 따위). 하나라도 있으면 정리를 시작하지 않아요.
        public Func<List<Attached>> FindAttached;
        // 이 길이 든 디스크가 컴퓨터 안의 것이 아니면 true
        public Func<string, bool> IsExternal = delegate { return false; };

        public string VaultHome { get { return Path.Combine(Home, "학기말정리_모음"); } }

        // 프로그램 이름이 똑같을 때만 켜진 것으로 봐요. 끝에 * 를 붙이면 그 글자로 시작하는 것을 모두 봐요.
        // (「msedge」로 찾을 때 다른 앱이 쓰는 「msedgewebview2」까지 잡히면 엣지를 영영 못 고르게 돼요.)
        public static bool NameMatches(string processName, string want)
        {
            if (want.EndsWith("*")) return processName.StartsWith(want.Substring(0, want.Length - 1), StringComparison.OrdinalIgnoreCase);
            return string.Equals(processName, want, StringComparison.OrdinalIgnoreCase);
        }

        static bool RealIsRunning(string want)
        {
            foreach (Process p in Process.GetProcesses())
            {
                try { if (NameMatches(p.ProcessName, want)) return true; }
                catch (InvalidOperationException) { }
                finally { p.Dispose(); }
            }
            return false;
        }

        public static Env Real()
        {
            Env e = new Env();
            e.Home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            e.Desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
            e.Documents = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments);
            e.Pictures = Environment.GetFolderPath(Environment.SpecialFolder.MyPictures);
            e.Videos = Environment.GetFolderPath(Environment.SpecialFolder.MyVideos);
            e.Music = Environment.GetFolderPath(Environment.SpecialFolder.MyMusic);
            e.Local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            e.Roaming = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
            e.LocalLow = Path.Combine(e.Home, "AppData", "LocalLow");
            e.Windows = Environment.GetFolderPath(Environment.SpecialFolder.Windows);
            e.ProgramData = Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData);
            e.ProgramFiles = Environment.GetEnvironmentVariable("ProgramW6432") ?? Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
            e.ProgramFilesX86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
            e.SystemRoot = Path.GetPathRoot(e.Home);
            e.Downloads = KnownDownloads(e.Home);
            e.FindAttached = delegate { return Outside.Find(e); };
            e.IsExternal = Outside.IsExternal;
            e.ExePath = System.Reflection.Assembly.GetExecutingAssembly().Location;
            e.RefreshCloud = delegate { ReadOneDrive(e); };
            e.RefreshCloud();
            return e;
        }

        // 원드라이브에 로그인되어 있을 때만 그 폴더를 「이어진 곳」으로 봐요.
        // (로그인하지 않아도 윈도우에는 원드라이브 프로그램과 빈 폴더가 기본으로 있어요.)
        static void ReadOneDrive(Env e)
        {
            e.CloudRoots.Clear();
            using (RegistryKey k = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\OneDrive\Accounts"))
            {
                if (k == null) return;
                foreach (string n in k.GetSubKeyNames())
                    using (RegistryKey a = k.OpenSubKey(n))
                    {
                        if (a == null || string.IsNullOrEmpty(a.GetValue("UserEmail") as string)) continue;
                        string dir = a.GetValue("UserFolder") as string;
                        if (!string.IsNullOrEmpty(dir) && Directory.Exists(dir)) AddCloud(e, dir);
                    }
            }
            if (e.CloudRoots.Count == 0) return;
            foreach (string v in new[] { "OneDrive", "OneDriveCommercial", "OneDriveConsumer" })
                AddCloud(e, Environment.GetEnvironmentVariable(v));
        }

        static void AddCloud(Env e, string p)
        {
            if (!string.IsNullOrEmpty(p) && !e.CloudRoots.Contains(p, StringComparer.OrdinalIgnoreCase)) e.CloudRoots.Add(p);
        }

        static string KnownDownloads(string home)
        {
            using (RegistryKey k = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders"))
            {
                string v = k == null ? null : k.GetValue("{374DE290-123F-4565-9164-39C4925E467B}") as string;
                if (!string.IsNullOrEmpty(v)) return Environment.ExpandEnvironmentVariables(v);
            }
            return Path.Combine(home, "Downloads");
        }

        // 가짜 컴퓨터. root 아래에 폴더 모양만 똑같이 만들어요.
        public static Env Practice(string root)
        {
            Env e = new Env();
            e.IsPractice = true;
            e.PracticeRoot = root;
            e.SystemRoot = root;
            e.Home = Path.Combine(root, "Users", "연습선생님");
            e.Desktop = Path.Combine(e.Home, "Desktop");
            e.Documents = Path.Combine(e.Home, "Documents");
            e.Downloads = Path.Combine(e.Home, "Downloads");
            e.Pictures = Path.Combine(e.Home, "Pictures");
            e.Videos = Path.Combine(e.Home, "Videos");
            e.Music = Path.Combine(e.Home, "Music");
            e.Local = Path.Combine(e.Home, "AppData", "Local");
            e.LocalLow = Path.Combine(e.Home, "AppData", "LocalLow");
            e.Roaming = Path.Combine(e.Home, "AppData", "Roaming");
            e.Windows = Path.Combine(root, "Windows");
            e.ProgramData = Path.Combine(root, "ProgramData");
            e.ProgramFiles = Path.Combine(root, "Program Files");
            e.ProgramFilesX86 = Path.Combine(root, "Program Files (x86)");
            e.IsRunning = delegate { return false; };
            List<Attached> none = new List<Attached>();
            e.FindAttached = delegate { return none; };
            return e;
        }
    }

    public class Attached
    {
        public string Name, HowTo;
        public Attached(string name, string howTo) { Name = name; HowTo = howTo; }
    }

    // 컴퓨터 바깥 저장소 찾기. 확실하지 않으면 바깥 것으로 봐요.
    public static class Outside
    {
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern Microsoft.Win32.SafeHandles.SafeFileHandle CreateFile(string name, uint access, uint share, IntPtr sec, uint mode, uint flags, IntPtr template);
        [DllImport("kernel32.dll", SetLastError = true)]
        static extern bool DeviceIoControl(Microsoft.Win32.SafeHandles.SafeFileHandle h, uint code, byte[] input, int inLen, byte[] output, int outLen, out int got, IntPtr overlapped);

        // 디스크가 어떤 선으로 이어졌는지(USB=7, SATA=11, NVMe=17 …). 모르면 -1
        static int BusType(string root)
        {
            using (var h = CreateFile(@"\\.\" + root.Substring(0, 2), 0, 3, IntPtr.Zero, 3, 0, IntPtr.Zero))
            {
                if (h.IsInvalid) return -1;
                byte[] ask = new byte[12], ans = new byte[1024];
                int got;
                const uint IOCTL_STORAGE_QUERY_PROPERTY = 0x2D1400;
                if (!DeviceIoControl(h, IOCTL_STORAGE_QUERY_PROPERTY, ask, ask.Length, ans, ans.Length, out got, IntPtr.Zero) || got < 32) return -1;
                return BitConverter.ToInt32(ans, 28);
            }
        }

        static readonly int[] Inside = { 1, 2, 3, 8, 10, 11, 17 }; // SCSI, ATAPI, ATA, RAID, SAS, SATA, NVMe

        public static bool IsExternal(string path)
        {
            if (Path.DirectorySeparatorChar != '\\') return false;
            string root = Path.GetPathRoot(Path.GetFullPath(path));
            if (root.Length < 2 || root[1] != ':') return true;
            if (string.Equals(root, Path.GetPathRoot(Environment.SystemDirectory), StringComparison.OrdinalIgnoreCase)) return false;
            DriveInfo d = new DriveInfo(root);
            if (d.DriveType != DriveType.Fixed) return true;
            try { if (d.IsReady && DriveMarks.LooksLikeName(d.VolumeLabel)) return true; }
            catch (IOException) { return true; }
            catch (UnauthorizedAccessException) { return true; }
            return !Inside.Contains(BusType(root));
        }

        // 프로그램을 드라이브나 USB 에서 바로 열었나요? 그러면 떼는 순간 프로그램도 사라져요.
        public static bool RunsFromOutside(Env e)
        {
            if (e.IsPractice || string.IsNullOrEmpty(e.ExePath)) return false;
            if (e.IsExternal(e.ExePath)) return true;
            foreach (string part in e.ExePath.Split(Path.DirectorySeparatorChar))
                if (DriveMarks.LooksLikeName(part)) return true;
            return false;
        }

        public static List<Attached> Find(Env e)
        {
            List<Attached> found = new List<Attached>();
            e.RefreshCloud();
            string gHow = "드라이브 설정(톱니바퀴) → 환경설정 → 계정 「연결 해제」, 그다음 「종료」해 주세요";
            if (e.IsRunning("GoogleDriveFS")) found.Add(new Attached("구글 드라이브가 켜져 있어요", gHow));
            else if (DriveMarks.HasAccount(e)) found.Add(new Attached("구글 드라이브 로그인이 남아 있어요", "드라이브를 다시 열어 " + gHow));
            if (e.CloudRoots.Count > 0) found.Add(new Attached("원드라이브에 로그인되어 있어요", "원드라이브 설정 → 계정 → 「이 PC 연결 해제」, 그다음 종료해 주세요"));
            foreach (string s in new[] { "Dropbox", "MYBOX*", "NaverCloud*", "NDrive*" })
                if (e.IsRunning(s)) found.Add(new Attached(s.TrimEnd('*') + " 가 켜져 있어요", "로그아웃하고 종료해 주세요"));
            if (Path.DirectorySeparatorChar != '\\') return found;
            foreach (DriveInfo d in DriveInfo.GetDrives())
            {
                if (d.DriveType == DriveType.CDRom) continue;
                if (d.DriveType == DriveType.Removable && !d.IsReady) continue; // 빈 카드 꽂는 곳
                if (!IsExternal(d.Name)) continue;
                string how = d.DriveType == DriveType.Network ? "네트워크 드라이브 「연결 끊기」를 해 주세요" : "USB·외장 디스크는 「안전하게 제거」한 뒤 뽑아 주세요. 구글 드라이브면 연결을 해제해 주세요";
                found.Add(new Attached(d.Name.Substring(0, 2) + " 바깥 저장소가 이어져 있어요", how));
            }
            return found;
        }
    }

    public static class Report
    {
        // 이 컴퓨터가 프로그램 눈에 어떻게 보이는지. 잘못 알아볼 때 까닭을 찾는 데 써요. 파일 이름은 넣지 않아요.
        public static string Describe(Env e)
        {
            StringBuilder b = new StringBuilder();
            b.AppendLine("버전 " + Build.Version + (e.IsPractice ? " · 연습 모드" : ""));
            if (Path.DirectorySeparatorChar == '\\' && !e.IsPractice)
                foreach (DriveInfo d in DriveInfo.GetDrives())
                {
                    string label = "";
                    try { if (d.IsReady) label = d.VolumeLabel; } catch (IOException) { } catch (UnauthorizedAccessException) { }
                    b.AppendLine(d.Name + "  종류 " + d.DriveType + "  이름 「" + label + "」  " + (d.DriveType == DriveType.CDRom ? "CD" : Outside.IsExternal(d.Name) ? "바깥 저장소로 봄" : "컴퓨터 안 디스크로 봄"));
                }
            b.AppendLine("구글 드라이브 켜짐: " + YesNo(e.IsRunning("GoogleDriveFS")) + " · 로그인 남음: " + YesNo(DriveMarks.HasAccount(e))
                + " · 설정 기록: " + (DriveMarks.Records(e) == null ? "못 읽음" : DriveMarks.Records(e).Count + "개"));
            b.AppendLine("원드라이브 로그인: " + YesNo(e.CloudRoots.Count > 0));
            b.AppendLine("프로그램 위치: " + (Outside.RunsFromOutside(e) ? "바깥 저장소나 드라이브 폴더" : "컴퓨터 안"));
            return b.ToString();
        }

        static string YesNo(bool v) { return v ? "예" : "아니요"; }
    }

    // 일반 폴더처럼 보이는 구글 드라이브 알아보기
    public static class DriveMarks
    {
        static readonly string[] Names = { "내 드라이브", "공유 드라이브", "구글 드라이브", "구글드라이브", "Google 드라이브", "My Drive", "Shared drives", "Google Drive", "GoogleDrive" };
        static readonly string[] Inner = { ".tmp.drivedownload", ".tmp.driveupload", ".shortcut-targets-by-id" };

        public static bool LooksLikeName(string name)
        {
            foreach (string n in Names) if (name.IndexOf(n, StringComparison.OrdinalIgnoreCase) >= 0) return true;
            return false;
        }

        static string Dir(Env e) { return Path.Combine(e.Local, "Google", "DriveFS"); }

        // 계정마다 숫자로 된 폴더가 하나씩 생겨요.
        public static bool HasAccount(Env e)
        {
            if (!Directory.Exists(Dir(e))) return false;
            try
            {
                foreach (string d in Directory.GetDirectories(Dir(e)))
                {
                    string n = Path.GetFileName(d);
                    if (n.Length >= 10 && n.All(char.IsDigit)) return true;
                }
                return false;
            }
            catch (IOException) { return true; }
            catch (UnauthorizedAccessException) { return true; }
        }

        // 드라이브가 적어 둔 설정 기록. 못 읽으면 null (= 확실하지 않음)
        public static List<string> Records(Env e)
        {
            List<string> text = new List<string>();
            if (!Directory.Exists(Dir(e))) return text;
            try
            {
                foreach (string f in Directory.GetFiles(Dir(e), "root_preference*"))
                    using (FileStream s = new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                    using (StreamReader r = new StreamReader(s, Encoding.UTF8)) text.Add(r.ReadToEnd());
                return text;
            }
            catch (IOException) { return null; }
            catch (UnauthorizedAccessException) { return null; }
        }

        // 기록에 이 폴더가 적혀 있나요? exact 면 바로 그 폴더만, 아니면 그 안쪽 폴더까지 봐요.
        public static bool Mentioned(List<string> records, string path, bool exact)
        {
            if (records == null) return true;
            string p = Fs.Norm(path);
            string key = p.Substring(Path.GetPathRoot(p).Length);
            if (key.Length == 0) return true;
            foreach (string r in records)
                for (int i = r.IndexOf(key, StringComparison.OrdinalIgnoreCase); i >= 0; i = r.IndexOf(key, i + 1, StringComparison.OrdinalIgnoreCase))
                {
                    int end = i + key.Length;
                    if (!exact || end >= r.Length || r[end] != Path.DirectorySeparatorChar) return true;
                }
            return false;
        }

        // 폴더 안쪽 어딘가에 드라이브 표시가 있나요?
        public static bool Inside(string path)
        {
            Stack<string> todo = new Stack<string>();
            todo.Push(Fs.Long(Path.GetFullPath(path)));
            while (todo.Count > 0)
            {
                string p = todo.Pop();
                string name = Path.GetFileName(p);
                if (!Directory.Exists(p)) continue;
                if (LooksLikeName(name) || Inner.Contains(name, StringComparer.OrdinalIgnoreCase)) return true;
                try
                {
                    if (Fs.IsLink(p)) continue;
                    foreach (string d in Directory.GetDirectories(p)) todo.Push(d);
                }
                catch (IOException) { return true; }
                catch (UnauthorizedAccessException) { return true; }
            }
            return false;
        }
    }

    public class Target
    {
        public string Id, Group, Title, Note;
        public string Folder;                 // 모음 폴더 안에서 쓸 이름
        public bool Recommended;
        public bool Personal;                 // 바탕화면·문서처럼 클라우드와 이어질 수 있는 곳
        public string[] CloseApps = new string[0];
        public string CloseHint;
        public List<string> Paths = new List<string>();
        public long Size;
        public int Files;
        public string Blocked;                // 비어 있지 않으면 지금은 고를 수 없어요
    }

    public class ScanResult
    {
        public List<Target> Targets = new List<Target>();
        public List<string> Skipped = new List<string>();   // 일부러 남긴 것과 그 까닭
    }

    public static class Fs
    {
        public static string Norm(string p)
        {
            string f = Path.GetFullPath(p);
            string root = Path.GetPathRoot(f);
            return f.Length > root.Length ? f.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar) : f;
        }

        public static bool Same(string a, string b)
        {
            return string.Equals(Norm(a), Norm(b), StringComparison.OrdinalIgnoreCase);
        }

        // child 가 parent 와 같거나 그 안에 있나요?
        public static bool IsUnder(string child, string parent)
        {
            if (string.IsNullOrEmpty(child) || string.IsNullOrEmpty(parent)) return false;
            string c = Norm(child), p = Norm(parent);
            if (string.Equals(c, p, StringComparison.OrdinalIgnoreCase)) return true;
            if (!p.EndsWith(Path.DirectorySeparatorChar.ToString())) p += Path.DirectorySeparatorChar;
            return c.StartsWith(p, StringComparison.OrdinalIgnoreCase);
        }

        public static bool Exists(string p) { return File.Exists(p) || Directory.Exists(p); }

        public static bool IsLink(string p)
        {
            return (File.GetAttributes(p) & FileAttributes.ReparsePoint) != 0;
        }

        // 다른 곳을 가리키는 폴더(연결 폴더)는 절대 따라 들어가지 않아요.
        public static void Measure(string path, ref long size, ref int files)
        {
            Stack<string> todo = new Stack<string>();
            todo.Push(Long(Path.GetFullPath(path)));
            while (todo.Count > 0)
            {
                string p = todo.Pop();
                try
                {
                    if (Directory.Exists(p))
                    {
                        if (IsLink(p)) continue;
                        foreach (string c in Directory.GetFileSystemEntries(p)) todo.Push(c);
                    }
                    else { size += new FileInfo(p).Length; files++; }
                }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
        }

        public static string Pretty(long b)
        {
            if (b >= 1L << 30) return (b / (double)(1L << 30)).ToString("0.0") + " GB";
            if (b >= 1L << 20) return (b / (double)(1L << 20)).ToString("0.0") + " MB";
            if (b >= 1L << 10) return (b / 1024.0).ToString("0") + " KB";
            return b + " B";
        }

        public static string Long(string p)
        {
            return Path.DirectorySeparatorChar == '\\' && !p.StartsWith(@"\\") ? @"\\?\" + p : p;
        }

        // 되돌릴 수 없는 지우기. 연결 폴더는 연결만 끊고 안쪽은 건드리지 않아요.
        public static void DeleteForever(string path, List<string> failed)
        {
            DeleteInner(Long(Path.GetFullPath(path)), failed);
        }

        static void DeleteInner(string p, List<string> failed)
        {
            try
            {
                FileAttributes a = File.GetAttributes(p);
                if ((a & FileAttributes.Directory) != 0)
                {
                    if ((a & FileAttributes.ReparsePoint) == 0)
                        foreach (string c in Directory.GetFileSystemEntries(p)) DeleteInner(c, failed);
                    if ((a & FileAttributes.ReadOnly) != 0) File.SetAttributes(p, FileAttributes.Directory);
                    Directory.Delete(p, false);
                }
                else
                {
                    if ((a & FileAttributes.ReadOnly) != 0) File.SetAttributes(p, FileAttributes.Normal);
                    File.Delete(p);
                }
            }
            catch (IOException) { failed.Add(p); }
            catch (UnauthorizedAccessException) { failed.Add(p); }
        }
    }

    public static class Guard
    {
        // 옮겨도 되는 길인지 마지막으로 한 번 더 봐요. null 이면 괜찮아요.
        public static string WhyNot(Env e, string path)
        {
            string p;
            try { p = Fs.Norm(path); }
            catch (ArgumentException) { return "주소를 읽을 수 없어요"; }
            catch (NotSupportedException) { return "주소를 읽을 수 없어요"; }
            if (p.StartsWith(@"\\")) return "네트워크 폴더는 지우지 않아요";
            if (e.IsExternal(p)) return "컴퓨터 바깥 저장소(드라이브·USB)예요";
            if (e.IsPractice && !Fs.IsUnder(p, e.PracticeRoot)) return "연습 폴더 바깥이에요";
            if (Fs.Same(p, Path.GetPathRoot(p))) return "드라이브 전체는 지우지 않아요";

            // 이 폴더들 자체나, 이 폴더를 품고 있는 폴더는 안 돼요.
            if (Fs.IsUnder(p, Path.Combine(e.Local, "Google", "DriveFS"))) return "구글 드라이브가 쓰는 폴더예요";
            foreach (string part in p.Split(Path.DirectorySeparatorChar))
                if (DriveMarks.LooksLikeName(part)) return "구글 드라이브 폴더로 보여요";

            string[] keep = { e.Home, e.Desktop, e.Documents, e.Downloads, e.Pictures, e.Videos, e.Music, e.Local, e.LocalLow,
                e.Roaming, e.Windows, e.ProgramData, e.ProgramFiles, e.ProgramFilesX86, Path.Combine(e.SystemRoot, "GPKI"), e.VaultHome, e.ExePath };
            foreach (string k in keep)
                if (!string.IsNullOrEmpty(k) && Fs.IsUnder(k, p)) return "윈도우나 이 프로그램이 쓰는 폴더예요";
            if (Fs.IsUnder(p, e.VaultHome)) return "모음 폴더 안쪽이에요";
            if (Fs.IsUnder(p, e.Windows) || Fs.IsUnder(p, e.ProgramData)) return "윈도우가 쓰는 폴더예요";
            foreach (string pf in new[] { e.ProgramFiles, e.ProgramFilesX86 })
                if (Fs.IsUnder(p, pf) && !IsNpkiUser(p, pf)) return "프로그램 폴더예요";
            return null;
        }

        static bool IsNpkiUser(string p, string pf)
        {
            string npki = Path.Combine(pf, "NPKI");
            if (!Fs.IsUnder(p, npki) || Fs.Same(p, npki)) return false;
            string[] parts = Fs.Norm(p).Substring(Fs.Norm(npki).Length + 1).Split(Path.DirectorySeparatorChar);
            return parts.Length >= 3 && string.Equals(parts[1], "USER", StringComparison.OrdinalIgnoreCase);
        }

        // 선생님이 직접 더한 폴더는 더 엄하게 봐요.
        public static string WhyNotCustom(Env e, string path)
        {
            string w = WhyNot(e, path);
            if (w != null) return w;
            if (Fs.IsUnder(path, Path.Combine(e.Home, "AppData"))) return "프로그램들이 쓰는 숨은 폴더예요";
            if (Fs.IsUnder(path, e.ProgramFiles) || Fs.IsUnder(path, e.ProgramFilesX86)) return "프로그램 폴더예요";
            if (!Directory.Exists(path)) return "폴더를 찾지 못했어요";
            if (Fs.IsLink(path)) return "다른 곳을 가리키는 연결 폴더예요";
            return null;
        }
    }

    public static class Scanner
    {
        public static ScanResult Scan(Env e, IEnumerable<string> customFolders)
        {
            ScanResult res = new ScanResult();
            List<Target> all = res.Targets;
            List<string> records = DriveMarks.Records(e);

            Target gpki = New(all, "gpki", "1. 인증서", "GPKI·EPKI 인증서(행정·교육)", true, "다른 곳에 옮겨 두었는지 꼭 확인해요.");
            gpki.Folder = "GPKI 인증서";
            foreach (string root in new[] { "GPKI", "EPKI" })
                CollectCerts(gpki, Path.Combine(e.SystemRoot, root));

            Target npki = New(all, "npki", "1. 인증서", "NPKI 공동인증서(은행 등)", true, "인증서 가운데 개인 것(USER 폴더)만 골라요.");
            npki.Folder = "NPKI 인증서";
            foreach (string b in new[] { e.LocalLow, e.ProgramFiles, e.ProgramFilesX86 })
                CollectNpki(npki, Path.Combine(b, "NPKI"));

            string kakaoFiles = Path.Combine(e.Documents, "카카오톡 받은 파일");
            string coolFiles = Path.Combine(e.Documents, "CoolMessenger Files");

            Target kakao = New(all, "kakao", "2. 메신저", "카카오톡 대화·로그인·받은 파일", true, "이 컴퓨터에 저장된 것만이에요. 휴대폰 카톡은 그대로예요.");
            AddIf(kakao, Path.Combine(e.Local, "Kakao", "KakaoTalk", "users"));
            if (FolderIsFree(e, res, records, "카카오톡 받은 파일", kakaoFiles)) AddIf(kakao, kakaoFiles);
            kakao.Folder = "카카오톡";
            kakao.CloseApps = new[] { "KakaoTalk" };
            kakao.CloseHint = "카카오톡에서 로그아웃한 다음 완전히 종료해 주세요";

            Target cool = New(all, "cool", "2. 메신저", "쿨메신저 쪽지·받은 파일", true, "쪽지가 이 컴퓨터에만 있을 수 있어요. 필요한 쪽지는 먼저 옮겨요.");
            AddIf(cool, Path.Combine(e.Local, "CoolMessenger", "Memo"));
            if (FolderIsFree(e, res, records, "쿨메신저 받은 파일", coolFiles)) AddIf(cool, coolFiles);
            cool.Folder = "쿨메신저";
            cool.CloseApps = new[] { "CoolMessenger*", "CoolMsg*" };
            cool.CloseHint = "쿨메신저에서 로그아웃한 다음 완전히 종료해 주세요";

            string[] apart = { kakaoFiles, coolFiles };
            Target desk = New(all, "desktop", "3. 내 파일", "바탕화면 파일·폴더", true, "바로가기 아이콘은 아래에 따로 있어요.");
            desk.Folder = "바탕화면";
            Target links = New(all, "links", "3. 내 파일", "바탕화면 바로가기 아이콘", false, "프로그램을 여는 아이콘이에요. 보통은 남겨요.");
            if (FolderIsFree(e, res, records, "바탕화면", e.Desktop)) foreach (string p in Children(e.Desktop))
            {
                string x = Path.GetExtension(p).ToLowerInvariant();
                AddPersonal(e, res, records, x == ".lnk" || x == ".url" ? links : desk, p, apart);
            }
            desk.Personal = links.Personal = true;
            Folder(e, res, records, "documents", "문서", e.Documents, apart);
            Folder(e, res, records, "downloads", "다운로드", e.Downloads, apart);
            Folder(e, res, records, "pictures", "사진", e.Pictures, apart);
            Folder(e, res, records, "videos", "동영상", e.Videos, apart);
            Folder(e, res, records, "music", "음악", e.Music, apart);

            Browser(all, "chrome", "크롬", Path.Combine(e.Local, "Google", "Chrome", "User Data"), "chrome");
            Browser(all, "edge", "엣지", Path.Combine(e.Local, "Microsoft", "Edge", "User Data"), "msedge");
            Browser(all, "whale", "웨일", Path.Combine(e.Local, "Naver", "Naver Whale", "User Data"), "whale");

            Target recent = New(all, "recent", "5. 사용 흔적", "최근에 연 파일 목록", true, "파일 이름이 남아 있는 목록이에요.");
            // 폴더째 옮기면 윈도우 탐색기가 붙잡고 있어서 실패해요. 안에 든 파일만 하나씩 골라요.
            string recentDir = Path.Combine(e.Roaming, "Microsoft", "Windows", "Recent");
            foreach (string p in Children(recentDir))
            {
                if (File.Exists(p)) { if (!Path.GetFileName(p).Equals("desktop.ini", StringComparison.OrdinalIgnoreCase)) recent.Paths.Add(p); }
                else if (!Fs.IsLink(p)) foreach (string f in Children(p)) if (File.Exists(f)) recent.Paths.Add(f);
            }
            Target sticky = New(all, "sticky", "5. 사용 흔적", "스티커 메모", false, "바탕화면에 붙여 둔 노란 메모예요.");
            AddIf(sticky, Path.Combine(e.Local, "Packages", "Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe", "LocalState"));
            sticky.CloseApps = new[] { "Microsoft.Notes", "StickyNot*" };
            sticky.CloseHint = "스티커 메모를 닫아 주세요";

            int n = 0;
            foreach (string c in customFolders ?? new string[0])
            {
                Target t = New(all, "custom" + (n++), "6. 직접 더한 폴더", c, false, "선생님이 더한 폴더예요.");
                t.Personal = true;
                t.Folder = "더한 폴더";
                string no = Guard.WhyNotCustom(e, c);
                if (no == null && (DriveMarks.Mentioned(records, c, false) || DriveMarks.Inside(c))) no = DriveWhy;
                if (no == null) AddIf(t, c); else res.Skipped.Add(c + " — " + no);
            }

            all.RemoveAll(delegate(Target t) { return t.Paths.Count == 0; });
            foreach (Target t in all)
            {
                foreach (string p in t.Paths) Fs.Measure(p, ref t.Size, ref t.Files);
                t.Blocked = WhyBlocked(e, t);
            }
            return res;
        }

        // 지금 건드리면 위험한 까닭. 옮기기 바로 전에도 다시 불러요.
        public static string WhyBlocked(Env e, Target t)
        {
            foreach (string a in t.CloseApps) if (e.IsRunning(a)) return t.CloseHint;
            if (!t.Personal) return null;
            foreach (string c in e.CloudRoots)
                foreach (string p in t.Paths)
                    if (Fs.IsUnder(p, c)) return "원드라이브와 이어진 폴더예요. 원드라이브 연결을 먼저 끊어 주세요";
            return null;
        }

        static Target New(List<Target> all, string id, string group, string title, bool rec, string note)
        {
            Target t = new Target();
            t.Id = id; t.Group = group; t.Title = title; t.Folder = title; t.Recommended = rec; t.Note = note;
            all.Add(t);
            return t;
        }

        static void AddIf(Target t, string p) { if (Fs.Exists(p)) t.Paths.Add(p); }

        const string DriveWhy = "구글 드라이브와 이어진(이어졌던) 폴더로 보여서 남겨요";

        // 바탕화면·문서 전체가 클라우드와 이어져 있으면 통째로 건너뛰어요.
        static bool FolderIsFree(Env e, ScanResult res, List<string> records, string name, string dir)
        {
            if (!Directory.Exists(dir)) return false;
            string why = null;
            if (records == null) why = "구글 드라이브 설정을 읽지 못해 확실하지 않아서 남겨요";
            else
                for (string up = Fs.Norm(dir); up != null && Path.GetPathRoot(up) != up; up = Path.GetDirectoryName(up))
                    if (DriveMarks.Mentioned(records, up, true)) { why = DriveWhy; break; }
            if (why == null && (Directory.Exists(Path.Combine(dir, ".tmp.drivedownload")) || Directory.Exists(Path.Combine(dir, ".tmp.driveupload")))) why = DriveWhy;
            if (why == null && e.IsExternal(dir)) why = "컴퓨터 바깥 저장소(드라이브·USB)에 있어서 남겨요";
            if (why == null) return true;
            res.Skipped.Add(name + " — " + why);
            return false;
        }

        static void Folder(Env e, ScanResult res, List<string> records, string id, string name, string dir, string[] apart)
        {
            Target t = New(res.Targets, id, "3. 내 파일", name + " 폴더 안의 파일", true, "폴더는 남기고 안에 든 것만 비워요.");
            t.Personal = true;
            t.Folder = name;
            if (FolderIsFree(e, res, records, name, dir))
                foreach (string p in Children(dir)) AddPersonal(e, res, records, t, p, apart);
        }

        static void Browser(List<Target> all, string id, string name, string dir, string exe)
        {
            Target t = New(all, id, "4. 인터넷 로그인", name + " 로그인·저장된 비밀번호·방문 기록", true,
                "즐겨찾기도 함께 지워져요. 계정 동기화를 켜 두었는지 먼저 확인해요.");
            AddIf(t, dir);
            t.Folder = name;
            t.CloseApps = new[] { exe };
            t.CloseHint = name + " 창을 모두 닫아 주세요 (안 닫히면 컴퓨터를 다시 켜요)";
        }

        static string[] Children(string dir)
        {
            try { return Directory.Exists(dir) ? Directory.GetFileSystemEntries(dir) : new string[0]; }
            catch (IOException) { return new string[0]; }
            catch (UnauthorizedAccessException) { return new string[0]; }
        }

        static void AddPersonal(Env e, ScanResult res, List<string> records, Target t, string p, string[] apart)
        {
            if (string.Equals(Path.GetFileName(p), "desktop.ini", StringComparison.OrdinalIgnoreCase)) return;
            foreach (string a in apart) if (Fs.Same(a, p)) return;
            string name = t.Folder + " › " + Path.GetFileName(p) + " — ";
            if (Directory.Exists(p) && Fs.IsLink(p))
            {
                // 「내 음악」 같은 윈도우의 숨은 연결 폴더는 말없이, 나머지 연결 폴더는 알리고 남겨요.
                if ((File.GetAttributes(p) & FileAttributes.Hidden) == 0) res.Skipped.Add(name + "다른 곳을 가리키는 연결 폴더라서 남겨요");
                return;
            }
            string why = Guard.WhyNot(e, p);
            if (why == null && Directory.Exists(p) && (DriveMarks.Mentioned(records, p, false) || DriveMarks.Inside(p))) why = DriveWhy;
            if (why != null) { res.Skipped.Add(name + why); return; }
            t.Paths.Add(p);
        }

        static readonly string[] CertExt = { ".cer", ".key", ".der", ".pfx", ".p12", ".cert" };

        static void CollectCerts(Target t, string dir)
        {
            if (!Directory.Exists(dir) || Fs.IsLink(dir)) return;
            foreach (string p in Children(dir))
            {
                if (Directory.Exists(p)) CollectCerts(t, p);
                else if (CertExt.Contains(Path.GetExtension(p).ToLowerInvariant())) t.Paths.Add(p);
            }
        }

        // NPKI\발급기관\USER\인증서이름 — 발급기관 공용 파일은 남겨요.
        static void CollectNpki(Target t, string npki)
        {
            foreach (string ca in Children(npki))
                foreach (string c in Children(Path.Combine(ca, "USER"))) t.Paths.Add(c);
        }
    }

    public class MoveResult
    {
        public int Moved;
        public List<string> Failed = new List<string>();
        public string Stopped;
        public List<string> Sessions = new List<string>();
    }

    // 바로 지우지 않고 「모음 폴더」 하나로 몰아요. 거기서 되돌리기 · 다른 곳에 복사 · 완전히 지우기를 골라요.
    public class Vault
    {
        readonly Env env;
        public Vault(Env e) { env = e; }

        const string ListName = "목록.tsv";
        const string SideName = "학기말정리_모음";

        string RootFor(string path)
        {
            if (env.IsPractice || Fs.Same(Path.GetPathRoot(Fs.Norm(path)), Path.GetPathRoot(Fs.Norm(env.Home)))) return env.VaultHome;
            return Path.Combine(Path.GetPathRoot(Fs.Norm(path)), SideName);
        }

        void CheckAllowed()
        {
            if (!env.IsPractice && !Build.AllowRealClean) throw new InvalidOperationException("시험판은 진짜 파일을 옮기거나 지우지 않아요");
        }

        public MoveResult Move(IEnumerable<Target> chosen, Action<string> progress)
        {
            CheckAllowed();
            MoveResult r = new MoveResult();
            string stamp = DateTime.Now.ToString("yyyyMMdd-HHmmss-fff");
            foreach (Target t in chosen)
            {
                // 도중에 USB 를 꽂거나 드라이브를 켜면 바로 멈춰요.
                List<Attached> on = env.FindAttached();
                if (on.Count > 0) { r.Stopped = on[0].Name + ". 떼어 낸 다음 다시 해 주세요."; return r; }
                string why = Scanner.WhyBlocked(env, t);
                if (why != null) { r.Failed.Add(t.Title + " — " + why); continue; }
                if (progress != null) progress(t.Title);
                foreach (string p in t.Paths)
                {
                    string bad = Guard.WhyNot(env, p);
                    if (bad != null) { r.Failed.Add(p + " — " + bad); continue; }
                    if (!Fs.Exists(p)) continue;
                    string session = Path.Combine(RootFor(p), stamp);
                    string slot = Path.Combine(session, t.Folder);
                    string to = FreeName(Path.Combine(slot, Path.GetFileName(Fs.Norm(p))), "");
                    try
                    {
                        Directory.CreateDirectory(slot);
                        if (!r.Sessions.Contains(session)) r.Sessions.Add(session);
                        // 옮기기 전에 먼저 적어요. 도중에 꺼져도 되돌릴 수 있어요.
                        File.AppendAllText(Path.Combine(session, ListName), t.Id + "\t" + to + "\t" + p + "\r\n", new UTF8Encoding(false));
                        if (Directory.Exists(p)) Directory.Move(p, to); else File.Move(p, to);
                        r.Moved++;
                    }
                    catch (IOException x) { r.Failed.Add(p + " — " + x.Message); }
                    catch (UnauthorizedAccessException) { r.Failed.Add(p + " — 권한이 없어요 (관리자에게 부탁해요)"); }
                }
            }
            return r;
        }

        static string FreeName(string want, string word)
        {
            string to = want;
            for (int i = 1; Fs.Exists(to); i++)
                to = Path.Combine(Path.GetDirectoryName(want), Path.GetFileNameWithoutExtension(want) + " (" + word + i + ")" + Path.GetExtension(want));
            return to;
        }

        public List<string> Sessions()
        {
            List<string> roots = new List<string>();
            roots.Add(env.VaultHome);
            if (!env.IsPractice)
                foreach (DriveInfo d in DriveInfo.GetDrives())
                    if (d.DriveType == DriveType.Fixed && !env.IsExternal(d.Name)) roots.Add(Path.Combine(d.RootDirectory.FullName, SideName));
            List<string> found = new List<string>();
            foreach (string r in roots)
                if (Directory.Exists(r))
                    foreach (string s in Directory.GetDirectories(r))
                        if (File.Exists(Path.Combine(s, ListName))) found.Add(s);
            found.Sort(StringComparer.Ordinal);
            return found;
        }

        public MoveResult Restore(string session)
        {
            CheckAllowed();
            MoveResult r = new MoveResult();
            string listFile = Path.Combine(session, ListName);
            List<string> left = new List<string>();
            foreach (string line in File.ReadAllLines(listFile, Encoding.UTF8))
            {
                string[] f = line.Split('\t');
                if (f.Length != 3) continue;
                string stored = f[1], orig = f[2];
                if (!Fs.IsUnder(stored, session) || !Fs.Exists(stored)) continue;
                string to = FreeName(orig, "되돌림 ");
                try
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(to));
                    if (Directory.Exists(stored)) Directory.Move(stored, to); else File.Move(stored, to);
                    r.Moved++;
                }
                catch (IOException x) { r.Failed.Add(orig + " — " + x.Message); left.Add(line); }
                catch (UnauthorizedAccessException) { r.Failed.Add(orig + " — 권한이 없어요"); left.Add(line); }
            }
            if (left.Count == 0) Fs.DeleteForever(session, new List<string>());
            else File.WriteAllLines(listFile, left.ToArray(), new UTF8Encoding(false));
            return r;
        }

        // 모음 폴더를 USB 같은 다른 곳에 복사하고, 크기와 개수가 같은지 확인해요. 원래 것은 그대로 둬요.
        public MoveResult CopyOut(string session, string destDir)
        {
            CheckAllowed();
            if (!Sessions().Contains(session)) throw new InvalidOperationException("모음 폴더가 아니에요: " + session);
            MoveResult r = new MoveResult();
            if (Fs.IsUnder(destDir, session) || Fs.IsUnder(destDir, env.Windows)) { r.Stopped = "다른 곳을 골라 주세요"; return r; }
            string to = FreeName(Path.Combine(destDir, "학기말정리_" + Path.GetFileName(session)), "");
            long a = 0, b = 0; int na = 0, nb = 0;
            Fs.Measure(session, ref a, ref na);
            Copy(Fs.Long(Path.GetFullPath(session)), Fs.Long(Path.GetFullPath(to)), r);
            Fs.Measure(to, ref b, ref nb);
            if (r.Failed.Count == 0 && (a != b || na != nb)) r.Failed.Add("복사한 크기나 개수가 달라요");
            r.Sessions.Add(to);
            return r;
        }

        static void Copy(string from, string to, MoveResult r)
        {
            try
            {
                if (Directory.Exists(from))
                {
                    if (Fs.IsLink(from)) return;
                    Directory.CreateDirectory(to);
                    foreach (string c in Directory.GetFileSystemEntries(from)) Copy(c, Path.Combine(to, Path.GetFileName(c)), r);
                }
                else { File.Copy(from, to, false); r.Moved++; }
            }
            catch (IOException x) { r.Failed.Add(from + " — " + x.Message); }
            catch (UnauthorizedAccessException) { r.Failed.Add(from + " — 권한이 없어요"); }
        }

        public List<string> Purge(string session)
        {
            CheckAllowed();
            List<string> failed = new List<string>();
            if (!Sessions().Contains(session)) throw new InvalidOperationException("모음 폴더가 아니에요: " + session);
            Fs.DeleteForever(session, failed);
            return failed;
        }
    }

    public class InstalledApp
    {
        public string Name, Publisher, Date, Command;
        public bool JustMe;       // 이 윈도우 사용자만 쓰도록 깔린 것
        public string Keep;       // 비어 있지 않으면 남기는 까닭
    }

    public static class Apps
    {
        static readonly string[] School = { "한컴", "한글과컴퓨터", "Hancom", "Hnc", "Microsoft Office", "Microsoft 365", "CoolMessenger", "쿨메신저" };
        static readonly string[] Safety = { "AhnLab", "V3", "nProtect", "INCA", "TouchEn", "RaonSecure", "Wizvera", "Veraport", "MarkAny", "Ksign",
            "DreamSecurity", "SoftForum", "XecureWeb", "AnySign", "Crosscert", "IPinside", "AXGATE", "ZoneGuard", "KeySharp", "YettieSoft", "VestCert", "INISAFE", "iniLINE", "GPKI", "EPKI", "Defender" };
        static readonly string[] Parts = { "Driver", "드라이버", "Redistributable", "Runtime", ".NET", "WebView2", "Intel", "Realtek", "NVIDIA", "EPSON", "Samsung", "Update Health", "Printer", "프린터" };

        public static string WhyKeep(string name, string publisher)
        {
            string s = name + " " + publisher;
            if (Has(s, Safety)) return "보안·인증 프로그램";
            if (Has(s, School)) return "학교에서 함께 쓰는 프로그램";
            if (Has(s, Parts)) return "컴퓨터 부품·프린터용";
            return null;
        }

        static bool Has(string s, string[] words)
        {
            foreach (string w in words) if (s.IndexOf(w, StringComparison.OrdinalIgnoreCase) >= 0) return true;
            return false;
        }

        public static List<InstalledApp> List(Env e)
        {
            List<InstalledApp> all = new List<InstalledApp>();
            if (e.IsPractice)
            {
                Sample(all, "연습용 그림 편집기", "연습 회사", true);
                Sample(all, "연습용 동영상 변환기", "연습 회사", false);
                Sample(all, "한컴오피스 (연습)", "한글과컴퓨터", false);
                Sample(all, "AhnLab V3 (연습)", "AhnLab", false);
                return all;
            }
            const string sub = @"Software\Microsoft\Windows\CurrentVersion\Uninstall";
            Read(all, RegistryHive.CurrentUser, RegistryView.Default, sub, true);
            Read(all, RegistryHive.LocalMachine, RegistryView.Registry64, sub, false);
            Read(all, RegistryHive.LocalMachine, RegistryView.Registry32, sub, false);
            return all.GroupBy(delegate(InstalledApp a) { return a.Name; }).Select(delegate(IGrouping<string, InstalledApp> g) { return g.First(); })
                .OrderBy(delegate(InstalledApp a) { return a.Keep == null ? 0 : 1; }).ThenByDescending(delegate(InstalledApp a) { return a.JustMe; })
                .ThenBy(delegate(InstalledApp a) { return a.Name; }, StringComparer.CurrentCulture).ToList();
        }

        static void Sample(List<InstalledApp> all, string name, string pub, bool me)
        {
            InstalledApp a = new InstalledApp();
            a.Name = name; a.Publisher = pub; a.JustMe = me; a.Date = ""; a.Keep = WhyKeep(name, pub);
            all.Add(a);
        }

        static void Read(List<InstalledApp> all, RegistryHive hive, RegistryView view, string sub, bool me)
        {
            using (RegistryKey b = RegistryKey.OpenBaseKey(hive, view))
            using (RegistryKey k = b.OpenSubKey(sub))
            {
                if (k == null) return;
                foreach (string n in k.GetSubKeyNames())
                    using (RegistryKey a = k.OpenSubKey(n))
                    {
                        if (a == null) continue;
                        string name = a.GetValue("DisplayName") as string;
                        string cmd = a.GetValue("UninstallString") as string;
                        if (string.IsNullOrEmpty(name) || string.IsNullOrEmpty(cmd)) continue;
                        if (Convert.ToString(a.GetValue("SystemComponent")) == "1" || a.GetValue("ParentKeyName") != null) continue;
                        InstalledApp i = new InstalledApp();
                        i.Name = name; i.Command = cmd; i.JustMe = me;
                        i.Publisher = a.GetValue("Publisher") as string ?? "";
                        string d = a.GetValue("InstallDate") as string ?? "";
                        i.Date = d.Length == 8 ? d.Substring(0, 4) + "-" + d.Substring(4, 2) + "-" + d.Substring(6, 2) : "";
                        i.Keep = WhyKeep(i.Name, i.Publisher);
                        all.Add(i);
                    }
            }
        }
    }

    public static class PracticeKit
    {
        public static Env Create(string root)
        {
            Env e = Env.Practice(root);
            Put(e.Desktop, "1학기 수업자료/국어 활동지.hwp", 40000);
            Put(e.Desktop, "1학기 수업자료/가족 소개.pptx", 900000);
            Put(e.Desktop, "회의록.hwpx", 30000);
            Put(e.Desktop, "한글.lnk", 900);
            Put(e.Desktop, "desktop.ini", 200);
            Put(e.Documents, "평가 계획.xlsx", 52000);
            Put(e.Documents, "카카오톡 받은 파일/사진 묶음.zip", 700000);
            Put(e.Documents, "CoolMessenger Files/Received Files/공문.pdf", 210000);
            Put(e.Downloads, "설치파일.exe", 1500000);
            Put(e.Pictures, "운동회.jpg", 600000);
            Put(e.Home, "내 드라이브/드라이브 원본.hwp", 300000);
            Put(e.Desktop, "공유 드라이브 자료/내 드라이브/건드리면 안 돼요.hwp", 300000);
            Put(e.Local, "Kakao/KakaoTalk/users/chat.edb", 420000);
            Put(e.Local, "CoolMessenger/Memo/연습.udb", 160000);
            Put(e.Local, "Google/Chrome/User Data/Default/Login Data", 48000);
            Put(e.Local, "Microsoft/Edge/User Data/Default/History", 48000);
            Put(e.Roaming, "Microsoft/Windows/Recent/평가 계획.xlsx.lnk", 700);
            Put(e.LocalLow, "NPKI/yessign/USER/연습인증서/signPri.key", 1300);
            Put(e.LocalLow, "NPKI/yessign/ca.der", 1100);
            Put(root, "GPKI/Certificate/class2/연습_sig.cer", 1200);
            Put(root, "GPKI/Certificate/class2/연습_sig.key", 1300);
            Put(root, "GPKI/gpkiapi.conf", 300);
            Put(e.Windows, "System32/kernel.txt", 100);
            Put(e.ProgramFiles, "Hnc/hwp.txt", 100);
            return e;
        }

        static void Put(string dir, string rel, int bytes)
        {
            string p = Path.Combine(dir, rel.Replace('/', Path.DirectorySeparatorChar));
            Directory.CreateDirectory(Path.GetDirectoryName(p));
            File.WriteAllBytes(p, new byte[bytes]);
        }
    }
}
