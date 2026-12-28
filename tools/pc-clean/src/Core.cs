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
        // 이 프로그램은 파일을 지우지 않아요. 한 폴더로 모으기까지만 해요.
        // 「살펴보기판」은 진짜 컴퓨터의 파일을 옮기지도 않아요(연습 모드에서만 끝까지 돌아가요).
        // 정식판은 build.cmd 가 /define:REAL 로 만들어요.
#if REAL
        public const string Version = "2.6";
        public const bool AllowRealClean = true;
#else
        public const string Version = "2.6 살펴보기판";
        public const bool AllowRealClean = false;
#endif
    }

    // 무슨 일을 했는지 한 줄씩 적어 두는 기록. 갑자기 꺼져도 어디까지 했는지 알 수 있어요.
    // 묶음 이름과 옮기는 파일·폴더 이름, 오류 내용을 적어요. 이 컴퓨터 안에만 남아요.
    public static class Log
    {
        public const string End = "끝";
        static readonly object gate = new object();
        public static string File_
        {
            get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "학기말정리도우미", "기록.txt"); }
        }

        public static void Write(string text)
        {
            try
            {
                lock (gate)
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(File_));
                    if (File.Exists(File_) && new FileInfo(File_).Length > 300000) File.Delete(File_);
                    File.AppendAllText(File_, DateTime.Now.ToString("MM-dd HH:mm:ss") + "  " + text.Replace("\r", " ").Replace("\n", " ") + "\r\n", new UTF8Encoding(false));
                }
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }

        // 지난번에 「끝」 없이 꺼졌으면 마지막 몇 줄을 돌려줘요. 잘 끝났거나 처음이면 null.
        public static string[] LastCrash()
        {
            try
            {
                if (!File.Exists(File_)) return null;
                string[] lines = File.ReadAllLines(File_, Encoding.UTF8).Where(delegate(string l) { return l.Trim().Length > 0; }).ToArray();
                if (lines.Length == 0 || lines[lines.Length - 1].EndsWith("  " + End)) return null;
                return lines.Skip(Math.Max(0, lines.Length - 8)).ToArray();
            }
            catch (IOException) { return null; }
            catch (UnauthorizedAccessException) { return null; }
        }

        // 윈도우가 적어 둔 「프로그램 오류」 기록에서 이 프로그램 것을 찾아요(지난 하루). 없으면 null.
        // 없다면 프로그램 스스로 죽은 것이 아니라 바깥에서 꺼졌을(보안 프로그램 등) 가능성이 커요.
        public static string WindowsCrashNote(string exePath)
        {
            try
            {
                string name = Path.GetFileName(exePath ?? "");
                if (name.Length == 0) return null;
                using (EventLog log = new EventLog("Application"))
                {
                    int n = log.Entries.Count;
                    for (int i = n - 1; i >= 0 && i >= n - 400; i--)
                    {
                        EventLogEntry x = log.Entries[i];
                        if (x.TimeGenerated < DateTime.Now.AddDays(-1)) break;
                        if (x.Source != ".NET Runtime" && x.Source != "Application Error") continue;
                        string m = x.Message ?? "";
                        if (m.IndexOf(name, StringComparison.OrdinalIgnoreCase) < 0) continue;
                        m = m.Replace("\r", " ").Replace("\n", " ");
                        return x.TimeGenerated.ToString("MM-dd HH:mm:ss") + " " + x.Source + ": " + (m.Length > 500 ? m.Substring(0, 500) : m);
                    }
                }
            }
            catch (Exception) { }
            return null;
        }
    }

    // 폴더가 어디 있는지 모아 둔 것. 연습 모드는 가짜 폴더를 가리켜요.
    public class Env
    {
        public bool IsPractice;
        public string PracticeRoot;
        public string Home, Desktop, Documents, Downloads, Pictures, Videos, Music;
        public string Local, LocalLow, Roaming, Windows, ProgramData, ProgramFiles, ProgramFilesX86, SystemRoot;
        public string ExePath;
        public List<string> CloudRoots = new List<string>();   // 원드라이브 폴더(지금 로그인된 것 + 이 프로그램으로 로그아웃한 것). 이 안은 모으지 않아요
        public bool CloudLive;                                  // 지금 원드라이브에 로그인되어 있나요?
        public const string OneDriveKey = @"Software\Microsoft\OneDrive\Accounts";
        public string OneDriveNote { get { return Path.Combine(Local, "학기말정리도우미", "원드라이브폴더.txt"); } }
        public string OneDriveSettings { get { return Path.Combine(Local, "Microsoft", "OneDrive", "settings"); } }
        public Action RefreshCloud = delegate { };
        public Func<string, bool> IsRunning = RealIsRunning;
        // 켜져 있는 프로그램을 닫아요. 먼저 창을 닫아 달라고 하고, 3초 안에 안 꺼지면 끝내요. 파일은 건드리지 않아요.
        public Action<string> Close = RealClose;

        static void RealClose(string want)
        {
            List<Process> mine = new List<Process>();
            foreach (Process p in Process.GetProcesses())
            {
                bool hit = false;
                try { hit = NameMatches(p.ProcessName, want); } catch (InvalidOperationException) { }
                if (hit) mine.Add(p); else p.Dispose();
            }
            foreach (Process p in mine) { try { p.CloseMainWindow(); } catch (InvalidOperationException) { } catch (System.ComponentModel.Win32Exception) { } }
            DateTime until = DateTime.Now.AddSeconds(3);
            foreach (Process p in mine)
            {
                try
                {
                    int left = (int)Math.Max(0, (until - DateTime.Now).TotalMilliseconds);
                    if (!p.WaitForExit(left)) { p.Kill(); p.WaitForExit(3000); }
                }
                catch (InvalidOperationException) { }
                catch (System.ComponentModel.Win32Exception) { }
                finally { p.Dispose(); }
            }
            System.Threading.Thread.Sleep(400);
        }

        // 지금 붙어 있는 바깥 저장소(드라이브·USB 따위). 하나라도 있으면 정리를 시작하지 않아요.
        public Func<List<Attached>> FindAttached;
        // 선생님이 「모두 끄고 넘어가기」를 골랐을 때만 true. 이어진 것이 남아 있어도 모으기를 시작해요.
        // 그래도 드라이브·USB·원드라이브 안의 길은 하나하나 다시 보고 건너뛰어요(Guard, WhyBlocked).
        public bool SkipGate;
        // 이 길이 든 디스크가 컴퓨터 안의 것이 아니면 true
        public Func<string, bool> IsExternal = delegate { return false; };

        // 모음 폴더. 따로 정하지 않으면 내 사용자 폴더 안에 만들어요.
        public const string VaultName = "학기말정리_모음";
        string vaultParent;
        public string DefaultVault { get { return Path.Combine(Home, VaultName); } }
        public string VaultHome { get { return vaultParent == null ? DefaultVault : Path.Combine(vaultParent, VaultName); } }
        public string VaultParent { get { return vaultParent ?? Home; } }
        // 컴퓨터 안의 다른 디스크(D: 따위). 여기에 둔 자료도 찾아서 보여 줘요.
        public List<string> OtherDrives = new List<string>();

        string VaultNote { get { return Path.Combine(Local, "학기말정리도우미", "모음폴더.txt"); } }

        // 모을 폴더를 바꿔요. null 이면 처음 자리로 돌아가요. 안 되는 까닭이 있으면 그 말을 돌려줘요.
        public string SetVault(string folder, bool remember)
        {
            if (folder != null)
            {
                string no = Guard.WhyNotVault(this, folder);
                if (no != null) return no;
                if (Fs.Same(folder, Home)) folder = null;
            }
            vaultParent = folder == null ? null : Fs.Norm(folder);
            if (vaultParent != null && !PastVaults.Contains(vaultParent, StringComparer.OrdinalIgnoreCase)) PastVaults.Add(vaultParent);
            if (!remember) return null;
            try
            {
                // 첫 줄은 지금 쓰는 곳(비어 있으면 처음 자리), 그 아래는 예전에 쓴 곳. 예전 곳에 모아 둔 것도 다시 찾으려고 적어 둬요.
                Directory.CreateDirectory(Path.GetDirectoryName(VaultNote));
                File.WriteAllLines(VaultNote, new[] { vaultParent ?? "" }.Concat(PastVaults).ToArray(), new UTF8Encoding(false));
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            return null;
        }

        // 예전에 모을 폴더로 정했던 곳들.
        public List<string> PastVaults = new List<string>();

        // 모음 폴더가 있을 수 있는 모든 자리. 이 안쪽과 이것을 품은 폴더는 다시 모으지 않아요.
        public List<string> AllVaults()
        {
            List<string> all = new List<string>();
            all.Add(VaultHome); all.Add(DefaultVault);
            foreach (string past in PastVaults) all.Add(Path.Combine(past, VaultName));
            return all;
        }

        // 지난번에 정한 모을 폴더를 다시 읽어요. 지금은 쓸 수 없는 곳이면 처음 자리를 써요.
        public void LoadVault()
        {
            try
            {
                if (!File.Exists(VaultNote)) return;
                string[] lines = File.ReadAllLines(VaultNote, Encoding.UTF8);
                foreach (string l in lines.Skip(1))
                    if (l.Trim().Length > 0 && !PastVaults.Contains(l.Trim(), StringComparer.OrdinalIgnoreCase)) PastVaults.Add(l.Trim());
                if (lines.Length > 0 && lines[0].Trim().Length > 0) SetVault(lines[0].Trim(), false);
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }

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
            foreach (DriveInfo d in DriveInfo.GetDrives())
                if (d.DriveType == DriveType.Fixed && d.IsReady && !Fs.Same(d.Name, e.SystemRoot) && !Outside.IsExternal(d.Name)) e.OtherDrives.Add(d.RootDirectory.FullName);
            e.LoadVault();
            return e;
        }

        // 원드라이브에 로그인되어 있을 때만 그 폴더를 「이어진 곳」으로 봐요.
        // (로그인하지 않아도 윈도우에는 원드라이브 프로그램과 빈 폴더가 기본으로 있어요.)
        static void ReadOneDrive(Env e)
        {
            e.CloudRoots.Clear();
            e.CloudLive = false;
            // 이 프로그램으로 로그아웃한 원드라이브 폴더도 계속 남겨요(구름에만 있는 파일이 들어 있을 수 있어요).
            try { if (File.Exists(e.OneDriveNote)) foreach (string l in File.ReadAllLines(e.OneDriveNote, Encoding.UTF8)) if (l.Trim().Length > 0) AddCloud(e, l.Trim()); }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            using (RegistryKey k = Registry.CurrentUser.OpenSubKey(OneDriveKey))
            {
                if (k == null) return;
                foreach (string n in k.GetSubKeyNames())
                    using (RegistryKey a = k.OpenSubKey(n))
                    {
                        if (a == null || string.IsNullOrEmpty(a.GetValue("UserEmail") as string)) continue;
                        string dir = a.GetValue("UserFolder") as string;
                        e.CloudLive = true;
                        if (!string.IsNullOrEmpty(dir) && Directory.Exists(dir)) AddCloud(e, dir);
                    }
            }
            if (!e.CloudLive) return;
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
            e.Close = delegate { };
            List<Attached> none = new List<Attached>();
            e.FindAttached = delegate { return none; };
            return e;
        }
    }

    public class Attached
    {
        public string Name, HowTo;
        public string Kind = "";   // "gdrive" 면 프로그램이 로그아웃을 도울 수 있어요
        public Attached(string name, string howTo) { Name = name; HowTo = howTo; }
        public Attached(string name, string howTo, string kind) { Name = name; HowTo = howTo; Kind = kind; }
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

        public static readonly string[] CloudApps = { "Dropbox", "MYBOX*", "NaverCloud*", "NDrive*" };

        public static List<Attached> Find(Env e)
        {
            List<Attached> found = new List<Attached>();
            e.RefreshCloud();
            string gHow = "드라이브 설정(톱니바퀴) → 환경설정 → 계정 「연결 해제」, 그다음 「종료」해 주세요";
            if (e.IsRunning("GoogleDriveFS")) found.Add(new Attached("구글 드라이브가 켜져 있어요", gHow, "gdrive"));
            else if (DriveMarks.HasAccount(e)) found.Add(new Attached("구글 드라이브 로그인이 남아 있어요", "드라이브를 다시 열어 " + gHow, "gdrive"));
            if (e.CloudLive) found.Add(new Attached("원드라이브에 로그인되어 있어요", "원드라이브 설정 → 계정 → 「이 PC 연결 해제」, 그다음 종료해 주세요", "onedrive"));
            foreach (string s in CloudApps)
                if (e.IsRunning(s)) found.Add(new Attached(s.TrimEnd('*') + " 가 켜져 있어요", "로그아웃하고 종료해 주세요", "app"));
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

        public static string Dir(Env e) { return Path.Combine(e.Local, "Google", "DriveFS"); }
        static string Kept(Env e) { return Path.Combine(e.Local, "학기말정리도우미", "드라이브기록.txt"); }

        // 로그아웃하면 드라이브가 적어 둔 기록도 함께 옮겨져요. 어느 폴더가 드라이브와 이어졌었는지 잊지 않게 따로 적어 둬요.
        public static bool KeepRecords(Env e)
        {
            List<string> now = Records(e);
            if (now == null) return false;
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(Kept(e)));
                File.WriteAllText(Kept(e), string.Join("\n", now.ToArray()), new UTF8Encoding(false));
                return true;
            }
            catch (IOException) { return false; }
            catch (UnauthorizedAccessException) { return false; }
        }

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
            try
            {
                if (File.Exists(Kept(e))) text.Add(File.ReadAllText(Kept(e), Encoding.UTF8));
                if (!Directory.Exists(Dir(e))) return text;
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
        public bool IsCert { get { return Group == Certs.Group; } }
        public List<string> Paths = new List<string>();
        public long Size;
        public int Files;
        public bool More;                     // 파일이 아주 많아 다 세지 않았어요(크기는 「이보다 많음」)
        public string Blocked;                // 비어 있지 않으면 지금은 고를 수 없어요
        public bool Closable;                 // 막힌 까닭이 「프로그램이 켜져 있어서」뿐이면 true. 닫고 나서 모을 수 있어요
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
        public static void Measure(string path, ref long size, ref int files) { Measure(path, ref size, ref files, null, int.MaxValue); }

        // limit 개까지 세면 그만 세고 false 를 돌려줘요(다 세면 true).
        public static bool Measure(string path, ref long size, ref int files, Action<int> tick, int limit)
        {
            int mine = 0;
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
                    else
                    {
                        size += new FileInfo(p).Length; files++;
                        if (tick != null && ++mine % 500 == 0) tick(mine);
                        if (files >= limit) return false;
                    }
                }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
            return true;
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

    // 인증서. 옮기면 업무포털 같은 곳에 로그인할 수 없어서, 사람이 직접 켤 때만 모아요.
    public static class Certs
    {
        public const string Group = "1. 인증서";
        public const string LooseId = "certs";
        public const string Warn = "처음에는 꺼 두었어요. 모으면 이 컴퓨터에서 업무포털 등에 인증서로 로그인할 수 없어요.";
        static readonly string[] Ext = { ".cer", ".der", ".pfx", ".p12", ".cert" };

        // 따로 둔 인증서로 보이나요? 폴더는 이름으로, 파일은 확장자로 봐요.
        public static bool Looks(string p)
        {
            string name = Path.GetFileName(p);
            if (Directory.Exists(p))
                return name.IndexOf("인증서", StringComparison.Ordinal) >= 0
                    || new[] { "GPKI", "EPKI", "NPKI" }.Contains(name, StringComparer.OrdinalIgnoreCase);
            string x = Path.GetExtension(p).ToLowerInvariant();
            if (Ext.Contains(x)) return true;
            // .key 는 발표 자료(키노트)이기도 해서 인증서 이름꼴일 때만
            return x == ".key" && (name.EndsWith("_sig.key", StringComparison.OrdinalIgnoreCase) || name.EndsWith("_env.key", StringComparison.OrdinalIgnoreCase)
                || name.Equals("signPri.key", StringComparison.OrdinalIgnoreCase) || name.Equals("kmPri.key", StringComparison.OrdinalIgnoreCase));
        }

        // 이름에서 주인을 알아내요. 「123홍길동001_sig.cer」, 「cn=홍길동()0012…,ou=…」 → 홍길동. 모르면 빈 글자.
        public static string Owner(string p)
        {
            string n = Path.GetFileName(p);
            if (n.StartsWith("cn=", StringComparison.OrdinalIgnoreCase)) n = n.Substring(3).Split('(', ',')[0];
            else
            {
                string x = Path.GetExtension(n).ToLowerInvariant();
                if (x != ".cer" && x != ".key") return "";
                n = Path.GetFileNameWithoutExtension(n);
                if (!n.EndsWith("_sig", StringComparison.OrdinalIgnoreCase) && !n.EndsWith("_env", StringComparison.OrdinalIgnoreCase)) return "";
                n = n.Substring(0, n.Length - 4);
            }
            return n.Trim("0123456789 ._-".ToCharArray());
        }

        public static string Owners(IEnumerable<string> paths)
        {
            string[] who = paths.Select(delegate(string p) { return Owner(p); }).Where(delegate(string w) { return w.Length > 0; }).Distinct().OrderBy(delegate(string w) { return w; }, StringComparer.Ordinal).ToArray();
            return string.Join(", ", who.Take(8).ToArray()) + (who.Length > 8 ? " 등 " + who.Length + "명" : "");
        }

        // 모아 둔 인증서 폴더에 누구 것이 들어 있는지. 2.5까지 모은 것(사람별로 안 나뉜 것)도 알아봐요.
        public static string OwnersIn(string dir)
        {
            try { return Owners(Directory.GetFileSystemEntries(dir).Concat(Directory.GetDirectories(dir).SelectMany(delegate(string d) { return Directory.GetFileSystemEntries(d); }))); }
            catch (IOException) { return ""; }
            catch (UnauthorizedAccessException) { return ""; }
        }
    }

    // 파일 종류 → 모음 폴더 안의 폴더 이름.
    public static class Kinds
    {
        public const string FolderSlot = "폴더";
        public const string Other = "그 밖의 파일";
        static readonly string[][] Table =
        {
            new[] { "한글 문서", ".hwp", ".hwpx", ".hwt", ".hml", ".hwtx" },
            new[] { "엑셀", ".xlsx", ".xls", ".xlsm", ".xlsb", ".csv", ".cell", ".ods" },
            new[] { "파워포인트", ".pptx", ".ppt", ".ppsx", ".pps", ".show", ".odp" },
            new[] { "워드·글", ".docx", ".doc", ".rtf", ".txt", ".odt", ".md" },
            new[] { "PDF", ".pdf" },
            new[] { "사진·그림", ".jpg", ".jpeg", ".png", ".gif", ".bmp", ".webp", ".heic", ".tif", ".tiff", ".svg", ".psd", ".ai", ".ico" },
            new[] { "동영상", ".mp4", ".mov", ".avi", ".mkv", ".wmv", ".webm", ".m4v", ".flv" },
            new[] { "음악·소리", ".mp3", ".wav", ".m4a", ".wma", ".flac", ".ogg", ".aac", ".mid" },
            new[] { "압축 파일", ".zip", ".7z", ".rar", ".egg", ".alz", ".tar", ".gz", ".iso" },
            new[] { "설치 파일·프로그램", ".exe", ".msi", ".bat", ".cmd", ".apk" },
            new[] { "바로가기", ".lnk", ".url" },
        };

        public static string Of(string path)
        {
            string x = (Path.GetExtension(path) ?? "").ToLowerInvariant();
            foreach (string[] row in Table)
                for (int i = 1; i < row.Length; i++) if (row[i] == x) return row[0];
            return Other;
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
                e.Roaming, e.Windows, e.ProgramData, e.ProgramFiles, e.ProgramFilesX86, Path.Combine(e.SystemRoot, "GPKI"), e.ExePath };
            foreach (string k in keep)
                if (!string.IsNullOrEmpty(k) && Fs.IsUnder(k, p)) return "윈도우나 이 프로그램이 쓰는 폴더예요";
            foreach (string part in p.Split(Path.DirectorySeparatorChar))
                if (string.Equals(part, Env.VaultName, StringComparison.OrdinalIgnoreCase)) return "모음 폴더예요";
            foreach (string v in e.AllVaults())
                if (Fs.IsUnder(v, p)) return "모음 폴더가 이 안에 있어요";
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

        // 모음 폴더를 둘 수 있는 곳인지 봐요. 컴퓨터 안의 보통 폴더만 돼요.
        public static string WhyNotVault(Env e, string folder)
        {
            string p;
            try { p = Fs.Norm(folder); }
            catch (ArgumentException) { return "주소를 읽을 수 없어요"; }
            catch (NotSupportedException) { return "주소를 읽을 수 없어요"; }
            if (p.StartsWith(@"\\")) return "네트워크 폴더에는 모을 수 없어요";
            if (!Directory.Exists(p)) return "폴더를 찾지 못했어요";
            if (e.IsExternal(p)) return "컴퓨터 바깥 저장소(드라이브·USB)예요. 먼저 컴퓨터 안에 모은 다음 직접 옮겨 주세요";
            if (e.IsPractice && !Fs.IsUnder(p, e.PracticeRoot)) return "연습 폴더 바깥이에요";
            if (Fs.IsUnder(p, Path.Combine(e.Local, "Google", "DriveFS"))) return "구글 드라이브가 쓰는 폴더예요";
            foreach (string part in p.Split(Path.DirectorySeparatorChar))
                if (DriveMarks.LooksLikeName(part)) return "구글 드라이브 폴더로 보여요";
            List<string> records = DriveMarks.Records(e);
            if (records == null) return "구글 드라이브 설정을 읽지 못해 확실하지 않아요. 처음 자리를 써 주세요";
            for (string up = p; up != null; up = Path.GetDirectoryName(up))
            {
                if (Path.GetPathRoot(up) != up && DriveMarks.Mentioned(records, up, true)) return "구글 드라이브와 이어진(이어졌던) 폴더로 보여요";
                if (Directory.Exists(Path.Combine(up, ".tmp.drivedownload")) || Directory.Exists(Path.Combine(up, ".tmp.driveupload"))) return "구글 드라이브와 이어진 폴더로 보여요";
                if (Fs.IsLink(up)) return "다른 곳을 가리키는 연결 폴더예요";
            }
            foreach (string c in e.CloudRoots) if (Fs.IsUnder(p, c)) return "원드라이브와 이어진 폴더예요";
            if (Fs.IsUnder(p, e.Windows) || Fs.IsUnder(p, e.ProgramData) || Fs.IsUnder(p, e.ProgramFiles) || Fs.IsUnder(p, e.ProgramFilesX86)) return "윈도우나 프로그램이 쓰는 폴더예요";
            if (Fs.IsUnder(p, Path.Combine(e.Home, "AppData"))) return "프로그램들이 쓰는 숨은 폴더예요";
            if (Fs.IsUnder(p, e.VaultHome) || Fs.IsUnder(p, e.DefaultVault)) return "모음 폴더 안쪽이에요";
            return null;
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
        public static ScanResult Scan(Env e, IEnumerable<string> customFolders) { return Scan(e, customFolders, null); }

        [ThreadStatic] static Action<string, int> note;
        public const int QuickLimit = 3000;
        // 찾기가 어디까지 왔는지(화면의 막대용). Steps 가 0 이면 아직 살펴보는 첫 단계예요.
        public static volatile int Step, Steps;

        // progress(지금 보는 곳, 지금까지 센 파일 수): 오래 걸릴 때 멈춘 것처럼 보이지 않게 알려 줘요.
        public static ScanResult Scan(Env e, IEnumerable<string> customFolders, Action<string, int> progress)
        {
            note = progress; Steps = 0; Step = 0;
            if (progress != null) progress("바탕화면·문서를 살펴보는 중", 0);
            ScanResult res = new ScanResult();
            List<Target> all = res.Targets;
            List<string> records = DriveMarks.Records(e);

            Target gpki = New(all, "gpki", "1. 인증서", "GPKI·EPKI 인증서(행정·교육)", false, Certs.Warn);
            gpki.Folder = "GPKI 인증서";
            foreach (string root in new[] { "GPKI", "EPKI" })
                CollectCerts(gpki, Path.Combine(e.SystemRoot, root));

            Target npki = New(all, "npki", "1. 인증서", "NPKI 공동인증서(은행 등)", false, Certs.Warn);
            npki.Folder = "NPKI 인증서";
            foreach (string b in new[] { e.LocalLow, e.ProgramFiles, e.ProgramFilesX86 })
                CollectNpki(npki, Path.Combine(b, "NPKI"));

            // 바탕화면·문서 따위에 따로 둔 인증서. 내 파일에 딸려 가지 않게 여기로 빼 놓아요(AddPersonal).
            Target loose = New(all, Certs.LooseId, Certs.Group, "바탕화면·문서 등에 따로 둔 인증서", false, Certs.Warn);
            loose.Personal = true; loose.Folder = "따로 둔 인증서";

            string kakaoFiles = Path.Combine(e.Documents, "카카오톡 받은 파일");
            string coolFiles = Path.Combine(e.Documents, "CoolMessenger Files");

            Target kakao = New(all, "kakao", "2. 메신저 로그아웃", "카카오톡 대화·로그인·받은 파일", true, "이 컴퓨터에 저장된 것만이에요. 휴대폰 카톡은 그대로예요.");
            AddIf(kakao, Path.Combine(e.Local, "Kakao", "KakaoTalk", "users"));
            if (FolderIsFree(e, res, records, "카카오톡 받은 파일", kakaoFiles)) AddIf(kakao, kakaoFiles);
            kakao.Folder = "카카오톡";
            kakao.CloseApps = new[] { "KakaoTalk" };
            kakao.CloseHint = "카카오톡에서 로그아웃한 다음 완전히 종료해 주세요";

            Target cool = New(all, "cool", "2. 메신저 로그아웃", "쿨메신저 쪽지·받은 파일", true, "쪽지가 이 컴퓨터에만 있을 수 있어요. 필요한 쪽지는 먼저 옮겨요.");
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

            Elsewhere(e, res, records, apart);

            int n = 0;
            foreach (string c in customFolders ?? new string[0])
            {
                Target t = New(all, "custom" + (n++), "7. 직접 더한 폴더", c, false, "선생님이 더한 폴더예요.");
                t.Personal = true;
                t.Folder = "더한 폴더";
                string no = Guard.WhyNotCustom(e, c);
                if (no == null && (DriveMarks.Mentioned(records, c, false) || DriveMarks.Inside(c))) no = DriveWhy;
                if (no == null) AddIf(t, c); else res.Skipped.Add(c + " — " + no);
            }

            all.RemoveAll(delegate(Target t) { return t.Paths.Count == 0; });
            foreach (Target t in all)
                if (t.IsCert)
                {
                    string who = Certs.Owners(t.Paths);
                    if (who.Length > 0) t.Note = "누구 것: " + who + "\n" + t.Note;
                }
            int seen = 0;
            Steps = all.Count; Step = 0;
            foreach (Target t in all)
            {
                // 브라우저·메신저 폴더는 작은 파일이 수만 개라서 다 세면 몇 분이 걸려요. 통째로 옮길 것이라 어느 만큼만 세고 넘어가요.
                int limit = t.Personal ? int.MaxValue : QuickLimit;
                foreach (string p in t.Paths)
                {
                    int before = t.Files;
                    Target tt = t;
                    if (t.Files < limit)
                        t.More |= !Fs.Measure(p, ref t.Size, ref t.Files, progress == null ? (Action<int>)null : delegate(int k) { progress(tt.Folder + " › " + Path.GetFileName(p), seen + k); }, limit);
                    else t.More = true;
                    seen += t.Files - before;
                }
                Step++;
                t.Blocked = WhyBlocked(e, t);
                t.Closable = t.Blocked != null && t.Blocked == t.CloseHint;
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
                    if (Fs.IsUnder(p, c)) return "원드라이브 폴더 안이라서 모으지 않아요";
            return null;
        }

        static readonly string[] HomeKeep = { "AppData", "Desktop", "Documents", "Downloads", "Pictures", "Videos", "Music", "Favorites", "Links",
            "Contacts", "Searches", "Saved Games", "3D Objects", "Application Data", "Local Settings", "My Documents", "Cookies", "NetHood", "PrintHood",
            "Recent", "SendTo", "Templates", "Start Menu", "시작 메뉴", "IntelGraphicsProfiles", "MicrosoftEdgeBackups" };
        static readonly string[] DiskKeep = { "Windows", "Program Files", "Program Files (x86)", "ProgramData", "Users", "PerfLogs", "Recovery",
            "System Volume Information", "Documents and Settings", "MSOCache", "Config.Msi", "GPKI", "EPKI", Env.VaultName };

        // 흔한 자리 말고 다른 곳에 둔 것: 내 사용자 폴더 바로 아래와, 컴퓨터 안의 다른 디스크(D: 따위).
        // 함께 쓰는 자료일 수 있어서 처음에는 꺼 두고, 선생님이 안을 보고 골라요.
        static void Elsewhere(Env e, ScanResult res, List<string> records, string[] apart)
        {
            string[] known = { e.Desktop, e.Documents, e.Downloads, e.Pictures, e.Videos, e.Music };
            Target home = New(res.Targets, "home", "6. 다른 곳에 둔 것", "내 사용자 폴더에 따로 둔 파일·폴더", false, "흔한 자리가 아닌 곳이에요. 안에 든 것을 보고 골라요.");
            home.Personal = true; home.Folder = "사용자 폴더";
            if (FolderIsFree(e, res, records, "사용자 폴더", e.Home))
                foreach (string p in Children(e.Home))
                {
                    string name = Path.GetFileName(p);
                    if (Plain(p) && !name.StartsWith(".") && !name.StartsWith("ntuser", StringComparison.OrdinalIgnoreCase) && !name.StartsWith("OneDrive", StringComparison.OrdinalIgnoreCase)
                        && !HomeKeep.Contains(name, StringComparer.OrdinalIgnoreCase) && !known.Any(delegate(string k) { return Fs.Same(k, p); }))
                        AddPersonal(e, res, records, home, p, apart);
                }
            foreach (string root in e.OtherDrives)
            {
                string letter = e.IsPractice ? "D:" : Fs.Norm(root).Substring(0, 2);
                Target t = New(res.Targets, "disk-" + letter.Substring(0, 1), "6. 다른 곳에 둔 것", letter + " 드라이브에 둔 파일·폴더", false, "함께 쓰는 자료일 수 있어요. 안에 든 것을 보고 골라요.");
                t.Personal = true; t.Folder = letter.Substring(0, 1) + " 드라이브";
                if (!FolderIsFree(e, res, records, letter + " 드라이브", root)) continue;
                foreach (string p in Children(root))
                {
                    string name = Path.GetFileName(p);
                    if (Plain(p) && !name.StartsWith("$") && !DiskKeep.Contains(name, StringComparer.OrdinalIgnoreCase)) AddPersonal(e, res, records, t, p, apart);
                }
            }
        }

        // 숨김·시스템 표시가 없는 보통 파일·폴더만.
        static bool Plain(string p)
        {
            try { return (File.GetAttributes(p) & (FileAttributes.Hidden | FileAttributes.System)) == 0; }
            catch (IOException) { return false; }
            catch (UnauthorizedAccessException) { return false; }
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
            Target t = New(all, id, "4. 브라우저 로그아웃", name + "을 로그아웃 상태로 (로그인·비밀번호·방문 기록)", true,
                "즐겨찾기도 함께 모음 폴더로 가요. 지워지지 않고, 되돌리면 그대로 돌아와요.");
            AddIf(t, dir);
            List<string> who = Accounts(Path.Combine(dir, "Local State"));
            if (who.Count > 0) t.Note = "로그인된 계정 " + who.Count + "개: " + string.Join(", ", who.ToArray()) + "\n" + t.Note;
            t.Folder = name;
            t.CloseApps = new[] { exe };
            t.CloseHint = name + " 창을 모두 닫아 주세요 (안 닫히면 컴퓨터를 다시 켜요)";
        }

        // 브라우저에 로그인된 계정 이름. 브라우저가 적어 둔 「Local State」 파일에서 읽기만 해요.
        public static List<string> Accounts(string localState)
        {
            List<string> who = new List<string>();
            try
            {
                if (!File.Exists(localState)) return who;
                string text;
                using (FileStream f = new FileStream(localState, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                using (StreamReader r = new StreamReader(f, Encoding.UTF8)) text = r.ReadToEnd();
                foreach (System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(text, "\"user_name\"\\s*:\\s*\"([^\"]+)\""))
                    if (!who.Contains(m.Groups[1].Value, StringComparer.OrdinalIgnoreCase)) who.Add(m.Groups[1].Value);
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            return who;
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
            if (note != null) note(t.Folder + " › " + Path.GetFileName(p) + " (드라이브와 이어졌는지 보는 중)", 0);
            if (Directory.Exists(p) && Fs.IsLink(p))
            {
                // 「내 음악」 같은 윈도우의 숨은 연결 폴더는 말없이, 나머지 연결 폴더는 알리고 남겨요.
                if ((File.GetAttributes(p) & FileAttributes.Hidden) == 0) res.Skipped.Add(name + "다른 곳을 가리키는 연결 폴더라서 남겨요");
                return;
            }
            if (string.Equals(Path.GetFileName(p), Env.VaultName, StringComparison.OrdinalIgnoreCase)) return;
            foreach (string v in e.AllVaults())
                if (Directory.Exists(v) && Fs.IsUnder(v, p)) { res.Skipped.Add(name + "모음 폴더가 이 안에 있어서 남겨요"); return; }
            string why = Guard.WhyNot(e, p);
            if (why == null && Directory.Exists(p) && (DriveMarks.Mentioned(records, p, false) || DriveMarks.Inside(p))) why = DriveWhy;
            if (why != null) { res.Skipped.Add(name + why); return; }
            // 인증서는 내 파일과 함께 가지 않아요. 직접 켤 때만 모으는 줄로 보내요.
            if (Certs.Looks(p))
                foreach (Target c in res.Targets) if (c.Id == Certs.LooseId) t = c;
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

    // 「모음 폴더」 하나로 몰기만 해요. 지우지 않아요. 되돌릴 수 있고, 옮기거나 지우는 것은 사람이 직접 해요.
    public class Vault
    {
        readonly Env env;
        public Vault(Env e) { env = e; }

        const string ListName = "목록.tsv";
        const string SideName = Env.VaultName;

        // 통째로 못 옮긴 폴더의 안쪽을 하나씩 옮겨요. 연결 폴더는 따라 들어가지 않고 그대로 남겨요.
        void MoveInside(string id, string session, string from, string to, MoveResult r, int depth)
        {
            string[] kids;
            try { kids = Directory.GetFileSystemEntries(from); }
            catch (IOException x) { r.Failed.Add(from + " — " + x.Message); return; }
            catch (UnauthorizedAccessException) { r.Failed.Add(from + " — 권한이 없어요"); return; }
            foreach (string k in kids)
            {
                string dest = FreeName(Path.Combine(to, Path.GetFileName(k)), "");
                try
                {
                    bool dir = Directory.Exists(k);
                    if (dir && Fs.IsLink(k)) continue;
                    string bad = Guard.WhyNot(env, k);
                    if (bad != null) { r.Failed.Add(k + " — " + bad); continue; }
                    Directory.CreateDirectory(to);
                    File.AppendAllText(Path.Combine(session, ListName), id + "\t" + dest + "\t" + k + "\r\n", new UTF8Encoding(false));
                    if (!dir) { File.Move(k, dest); r.Moved++; continue; }
                    try { Directory.Move(k, dest); r.Moved++; }
                    catch (IOException) { if (depth < 8) MoveInside(id, session, k, dest, r, depth + 1); else r.Failed.Add(k + " — 쓰이는 중이에요"); }
                }
                catch (IOException x) { r.Failed.Add(k + " — " + x.Message); if (!env.IsPractice) Log.Write("  못 옮김: " + Path.GetFileName(k) + " — " + x.Message); }
                catch (UnauthorizedAccessException) { r.Failed.Add(k + " — 권한이 없어요"); }
            }
        }

        static void PutBack(string stored, string orig)
        {
            foreach (string k in Directory.GetFileSystemEntries(stored))
            {
                string dest = Path.Combine(orig, Path.GetFileName(k));
                if (Directory.Exists(k) && Directory.Exists(dest) && !Fs.IsLink(dest)) { PutBack(k, dest); continue; }
                dest = FreeName(dest, "되돌림 ");
                if (Directory.Exists(k)) Directory.Move(k, dest); else File.Move(k, dest);
            }
            Directory.Delete(stored, false);
        }

        string RootFor(string path)
        {
            if (env.IsPractice || Fs.Same(Path.GetPathRoot(Fs.Norm(path)), Path.GetPathRoot(Fs.Norm(env.VaultHome)))) return env.VaultHome;
            return Path.Combine(Path.GetPathRoot(Fs.Norm(path)), SideName);
        }

        void CheckAllowed()
        {
            if (!env.IsPractice && !Build.AllowRealClean) throw new InvalidOperationException("살펴보기판은 진짜 파일을 옮기지 않아요");
        }

        public MoveResult Move(IEnumerable<Target> chosen, Action<string> progress) { return Move(chosen, progress, false); }

        // closeRunning 이 true 면 켜져 있는 프로그램(크롬·카카오톡 따위)을 닫고 나서 모아요.
        public MoveResult Move(IEnumerable<Target> chosen, Action<string> progress, bool closeRunning)
        {
            CheckAllowed();
            MoveResult r = new MoveResult();
            string stamp = DateTime.Now.ToString("yyyyMMdd-HHmmss-fff");
            foreach (Target t in chosen)
            {
                // 도중에 USB 를 꽂거나 드라이브를 켜면 바로 멈춰요.
                List<Attached> on = env.SkipGate ? new List<Attached>() : env.FindAttached();
                if (on.Count > 0) { r.Stopped = on[0].Name + ". 떼어 낸 다음 다시 해 주세요."; return r; }
                string why = Scanner.WhyBlocked(env, t);
                if (why != null && closeRunning && why == t.CloseHint)
                {
                    foreach (string a in t.CloseApps) if (env.IsRunning(a)) env.Close(a);
                    why = Scanner.WhyBlocked(env, t);
                }
                if (why != null) { r.Failed.Add(t.Title + " — " + why); continue; }
                if (progress != null) progress(t.Title);
                if (!env.IsPractice) Log.Write("모으는 중: " + t.Folder + " (" + t.Paths.Count + "개)");
                foreach (string p in t.Paths)
                {
                    if (!env.IsPractice) Log.Write("  옮김: " + t.Folder + (t.IsCert ? "" : " › " + Path.GetFileName(p)));
                    string bad;
                    try { bad = Guard.WhyNot(env, p); }
                    catch (Exception x) { bad = x.Message; Log.Write("  오류: " + x); }
                    if (bad != null) { r.Failed.Add(p + " — " + bad); if (!env.IsPractice) Log.Write("  남김: " + bad); continue; }
                    if (!Fs.Exists(p)) continue;
                    string session = Path.Combine(RootFor(p), stamp);
                    // 내 파일은 종류별 폴더(한글 문서, 엑셀, 사진 …)에, 폴더째인 것은 「폴더」 아래 원래 자리 이름으로 모아요.
                    // 인증서는 사람마다 폴더를 나눠서 누구 것인지 알아볼 수 있게 해요.
                    string slot = t.IsCert ? Path.Combine(session, t.Folder, Certs.Owner(p))
                        : !t.Personal ? Path.Combine(session, t.Folder)
                        : Directory.Exists(p) ? Path.Combine(session, Kinds.FolderSlot, t.Folder)
                        : Path.Combine(session, Kinds.Of(p));
                    string to = FreeName(Path.Combine(slot, Path.GetFileName(Fs.Norm(p))), "");
                    try
                    {
                        Directory.CreateDirectory(slot);
                        if (!r.Sessions.Contains(session)) r.Sessions.Add(session);
                        // 옮기기 전에 먼저 적어요. 도중에 꺼져도 되돌릴 수 있어요.
                        File.AppendAllText(Path.Combine(session, ListName), t.Id + "\t" + to + "\t" + p + "\r\n", new UTF8Encoding(false));
                        if (Directory.Exists(p))
                        {
                            bool whole = true;
                            try { Directory.Move(p, to); }
                            catch (IOException) { whole = false; }
                            catch (UnauthorizedAccessException) { whole = false; }
                            if (!whole)
                            {
                                // 폴더가 열려 있거나(탐색기 창, 메신저) 쓰이는 중이면 통째로는 못 옮겨요.
                                // 그럴 때는 폴더는 남기고 안에 든 것을 하나씩 옮겨요.
                                if (!env.IsPractice) Log.Write("  폴더가 쓰이는 중이라 안에 든 것을 하나씩 옮겨요");
                                int before = r.Moved;
                                MoveInside(t.Id, session, p, to, r, 0);
                                if (r.Moved == before) r.Failed.Add(p + " — 폴더가 열려 있어요. 창과 프로그램을 닫고 다시 해 주세요");
                            }
                            else r.Moved++;
                        }
                        else { File.Move(p, to); r.Moved++; }
                    }
                    catch (IOException x) { r.Failed.Add(p + " — " + x.Message); if (!env.IsPractice) Log.Write("  못 옮김: " + x.Message); }
                    catch (UnauthorizedAccessException) { r.Failed.Add(p + " — 권한이 없어요 (관리자에게 부탁해요)"); if (!env.IsPractice) Log.Write("  못 옮김: 권한 없음"); }
                    catch (Exception x) { r.Failed.Add(p + " — " + x.Message); Log.Write("  오류: " + x); }
                }
            }
            return r;
        }

        // 구글 드라이브 로그아웃: 드라이브 프로그램을 끄고, 이 컴퓨터에 남은 로그인 폴더를 모음 폴더로 옮겨요.
        // 드라이브 안의 파일(구름 위의 것, G: 따위)은 건드리지 않아요. 되돌리면 다시 로그인된 상태가 돼요.
        public const string DriveSlot = "구글 드라이브 로그인";
        public MoveResult SignOutDrive()
        {
            CheckAllowed();
            MoveResult r = new MoveResult();
            string dir = DriveMarks.Dir(env);
            if (!Directory.Exists(dir)) return r;
            if (!DriveMarks.KeepRecords(env)) { r.Failed.Add("드라이브 설정을 읽지 못했어요. 드라이브 창에서 직접 「연결 해제」해 주세요"); return r; }
            if (env.IsRunning("GoogleDriveFS")) env.Close("GoogleDriveFS");
            if (env.IsRunning("GoogleDriveFS")) { r.Failed.Add("구글 드라이브가 꺼지지 않았어요. 드라이브 창에서 직접 「종료」해 주세요"); return r; }
            string session = Path.Combine(RootFor(dir), DateTime.Now.ToString("yyyyMMdd-HHmmss-fff"));
            string slot = Path.Combine(session, DriveSlot);
            string to = Path.Combine(slot, "DriveFS");
            try
            {
                Directory.CreateDirectory(slot);
                r.Sessions.Add(session);
                File.AppendAllText(Path.Combine(session, ListName), "gdrive\t" + to + "\t" + dir + "\r\n", new UTF8Encoding(false));
                Directory.Move(dir, to);
                r.Moved++;
            }
            catch (IOException x) { r.Failed.Add("구글 드라이브 로그인 폴더 — " + x.Message); }
            catch (UnauthorizedAccessException) { r.Failed.Add("구글 드라이브 로그인 폴더 — 권한이 없어요"); }
            return r;
        }

        // 원드라이브 로그아웃: 원드라이브를 끄고, 계정 기록(레지스트리)을 파일로 떠서 모음 폴더에 두고, 설정 폴더도 모음 폴더로 옮긴 뒤 계정 기록을 비워요.
        // 원드라이브 폴더 안의 파일은 건드리지 않아요. 그 폴더는 로그아웃한 뒤에도 계속 모으지 않아요.
        public const string OneSlot = "원드라이브 로그인";
        public MoveResult SignOutOneDrive()
        {
            CheckAllowed();
            MoveResult r = new MoveResult();
            if (env.IsPractice) return r;
            env.RefreshCloud();
            if (!env.CloudLive) return r;
            string session = Path.Combine(env.VaultHome, DateTime.Now.ToString("yyyyMMdd-HHmmss-fff"));
            string slot = Path.Combine(session, OneSlot);
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(env.OneDriveNote));
                File.WriteAllLines(env.OneDriveNote, env.CloudRoots.ToArray(), new UTF8Encoding(false));
                if (env.IsRunning("OneDrive")) env.Close("OneDrive");
                if (env.IsRunning("OneDrive")) { r.Failed.Add("원드라이브가 꺼지지 않았어요"); return r; }
                Directory.CreateDirectory(slot);
                r.Sessions.Add(session);
                File.AppendAllText(Path.Combine(session, ListName), "", new UTF8Encoding(false));
                string reg = Path.Combine(slot, "원드라이브 계정 기록.reg");
                ProcessStartInfo si = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "reg.exe"), "export \"HKCU\\" + Env.OneDriveKey + "\" \"" + reg + "\" /y");
                si.UseShellExecute = false; si.CreateNoWindow = true;
                using (Process p = Process.Start(si)) { p.WaitForExit(15000); }
                if (!File.Exists(reg) || new FileInfo(reg).Length < 50) { r.Failed.Add("계정 기록을 따로 떠 두지 못해서 그만뒀어요"); return r; }
                if (Directory.Exists(env.OneDriveSettings))
                {
                    string to = Path.Combine(slot, "settings");
                    File.AppendAllText(Path.Combine(session, ListName), "onedrive\t" + to + "\t" + env.OneDriveSettings + "\r\n", new UTF8Encoding(false));
                    Directory.Move(env.OneDriveSettings, to);
                    r.Moved++;
                }
                Registry.CurrentUser.DeleteSubKeyTree(Env.OneDriveKey, false);
                r.Moved++;
                env.RefreshCloud();
            }
            catch (IOException x) { r.Failed.Add("원드라이브 — " + x.Message); }
            catch (UnauthorizedAccessException) { r.Failed.Add("원드라이브 — 권한이 없어요"); }
            catch (System.ComponentModel.Win32Exception x) { r.Failed.Add("원드라이브 — " + x.Message); }
            return r;
        }

        // 「모두 끄고 넘어가기」: 구글 드라이브는 로그아웃하고, 원드라이브·다른 클라우드·메신저·브라우저는 꺼요.
        // 끌 수 없는 것(USB 따위)은 건너뛰어요. 그 안의 파일은 모으지 않아요. 한 일을 한 줄씩 돌려줘요.
        static readonly string[][] ToClose = {
            new[] { "카카오톡", "KakaoTalk" }, new[] { "쿨메신저", "CoolMessenger*", "CoolMsg*" },
            new[] { "크롬", "chrome" }, new[] { "엣지", "msedge" }, new[] { "웨일", "whale" } };

        public List<string> ForceDetach()
        {
            CheckAllowed();
            List<string> did = new List<string>();
            if (env.IsRunning("GoogleDriveFS") || DriveMarks.HasAccount(env))
            {
                MoveResult r = SignOutDrive();
                did.Add(r.Failed.Count == 0 ? "구글 드라이브를 끄고 로그아웃했어요." : "구글 드라이브: " + string.Join(" / ", r.Failed.ToArray()));
            }
            env.RefreshCloud();
            if (env.CloudLive)
            {
                MoveResult r = SignOutOneDrive();
                did.Add(r.Failed.Count == 0 ? "원드라이브를 끄고 로그아웃했어요." : "원드라이브: " + string.Join(" / ", r.Failed.ToArray()));
            }
            else if (env.IsRunning("OneDrive")) { env.Close("OneDrive"); did.Add("원드라이브를 껐어요."); }
            foreach (string a in Outside.CloudApps)
                if (env.IsRunning(a)) { env.Close(a); did.Add(a.TrimEnd('*') + (env.IsRunning(a) ? " 를 끄지 못했어요." : " 를 껐어요.")); }
            foreach (string[] c in ToClose)
            {
                bool on = false;
                foreach (string a in c.Skip(1)) if (env.IsRunning(a)) { env.Close(a); on = true; }
                if (on) did.Add(c[0] + (c.Skip(1).Any(delegate(string a) { return env.IsRunning(a); }) ? " 을(를) 끄지 못했어요." : " 을(를) 껐어요."));
            }
            env.SkipGate = true;
            return did;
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
            if (!Fs.Same(env.DefaultVault, env.VaultHome)) roots.Add(env.DefaultVault);
            foreach (string past in env.PastVaults)
                if (Guard.WhyNotVault(env, past) == null || Fs.Same(Path.Combine(past, SideName), env.VaultHome)) roots.Add(Path.Combine(past, SideName));
            if (!env.IsPractice)
                foreach (DriveInfo d in DriveInfo.GetDrives())
                    if (d.DriveType == DriveType.Fixed && !env.IsExternal(d.Name)) roots.Add(Path.Combine(d.RootDirectory.FullName, SideName));
            List<string> found = new List<string>();
            foreach (string r in roots.Distinct(StringComparer.OrdinalIgnoreCase))
            {
                try
                {
                    if (Directory.Exists(r))
                        foreach (string s in Directory.GetDirectories(r))
                            if (File.Exists(Path.Combine(s, ListName))) found.Add(s);
                }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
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
                    // 폴더는 남기고 안쪽만 모았던 것이면, 남아 있는 그 폴더 안으로 다시 넣어요.
                    if (Directory.Exists(stored) && Directory.Exists(orig) && !Fs.IsLink(orig)) { PutBack(stored, orig); r.Moved++; continue; }
                    if (Directory.Exists(stored)) Directory.Move(stored, to); else File.Move(stored, to);
                    r.Moved++;
                }
                catch (IOException x) { r.Failed.Add(orig + " — " + x.Message); left.Add(line); }
                catch (UnauthorizedAccessException) { r.Failed.Add(orig + " — 권한이 없어요"); left.Add(line); }
            }
            // 원드라이브 로그아웃을 되돌릴 때는 떠 두었던 계정 기록도 다시 넣어요.
            string reg = Path.Combine(session, OneSlot, "원드라이브 계정 기록.reg");
            if (left.Count == 0 && !env.IsPractice && File.Exists(reg))
            {
                try
                {
                    ProcessStartInfo si = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "reg.exe"), "import \"" + reg + "\"");
                    si.UseShellExecute = false; si.CreateNoWindow = true;
                    using (Process p = Process.Start(si)) { p.WaitForExit(15000); if (p.ExitCode != 0) { r.Failed.Add("원드라이브 계정 기록을 되돌리지 못했어요"); left.Add(""); } else r.Moved++; }
                    env.RefreshCloud();
                }
                catch (System.ComponentModel.Win32Exception x) { r.Failed.Add("원드라이브 계정 기록 — " + x.Message); left.Add(""); }
                catch (InvalidOperationException x) { r.Failed.Add("원드라이브 계정 기록 — " + x.Message); left.Add(""); }
            }
            if (left.Count == 0) Fs.DeleteForever(session, new List<string>());
            else File.WriteAllLines(listFile, left.Where(delegate(string l) { return l.Length > 0; }).ToArray(), new UTF8Encoding(false));
            return r;
        }
    }

    public class InstalledApp
    {
        public string Name, Publisher, Date, Command;
        public bool JustMe;       // 이 윈도우 사용자만 쓰도록 깔린 것
        public string Keep;       // 비어 있지 않으면 남기는 까닭(기본 프로그램)
        public string Remove;     // 비어 있지 않으면 지우기를 권하는 까닭. 둘 다 비면 「확인 필요」
    }

    public static class Apps
    {
        // 기본 프로그램: 윈도우·학교 업무·보안·부품용. 이름으로 짐작하는 초안이라 틀릴 수 있어요.
        static readonly string[] School = { "한컴", "한글과컴퓨터", "Hancom", "Hnc", "Microsoft Office", "Microsoft 365", "Office 16", "CoolMessenger", "쿨메신저",
            "NEIS", "나이스", "에듀파인", "edufine", "KERIS", "교육청", "업무포털", "MagicLine", "CrossEX", "ezPDF", "OZ Viewer", "OZ Report", "Crownix", "Report Designer", "RD Viewer", "UbiViewer", "UbiReport",
            "Google Chrome", "Google Drive", "Microsoft Edge", "Whale", "웨일" };
        static readonly string[] Safety = { "AhnLab", "V3", "nProtect", "INCA", "TouchEn", "RaonSecure", "Wizvera", "Veraport", "MarkAny", "Ksign", "KSign", "Fasoo", "SoftCamp", "Document Security",
            "DreamSecurity", "SoftForum", "XecureWeb", "AnySign", "Crosscert", "IPinside", "AXGATE", "ZoneGuard", "KeySharp", "YettieSoft", "VestCert", "INISAFE", "iniLINE", "GPKI", "EPKI", "Defender",
            "ALYac", "알약", "내PC지키미", "PC지키미", "Privacy-i", "PrivacyI", "SecuDrive", "TrustNet", "NetClient", "Delfino", "ezCertificate", "UniSign", "CertShare", "SSLVPN", "Secure", "보안", "백신", "Genian", "Patch" };
        static readonly string[] Parts = { "Driver", "드라이버", "Redistributable", "Runtime", ".NET", "WebView2", "Intel", "Realtek", "NVIDIA", "AMD ", "EPSON", "Samsung", "삼성", "LG ", "Canon", "HP ", "Brother", "SINDOH", "신도", "Fuji", "Xerox", "Kyocera", "Lenovo", "Dell", "Synaptics", "Update Health", "Printer", "프린터", "Scan", "스캐너", "Windows", "Microsoft Visual C++", "Microsoft Update", "DirectX" };
        // 개인이 깐 것으로 보이는 것: 지우기를 권해요.
        static readonly string[] Personal = { "KakaoTalk", "카카오톡", "Discord", "Telegram", "Steam", "Epic Games", "Riot", "League of Legends", "Battle.net", "Nexon", "넥슨", "게임",
            "Torrent", "토렌트", "Dropbox", "MYBOX", "Naver Cloud", "Spotify", "Melon", "멜론", "Genie", "지니뮤직", "iTunes", "iCloud", "Netflix", "WeChat", "Zalo", "Slack", "Notion", "Evernote", "Bandicam", "반디캠", "OBS Studio" };

        public static string WhyKeep(string name, string publisher)
        {
            string s = name + " " + publisher;
            if (Has(s, Safety)) return "보안·인증 프로그램";
            if (Has(s, School)) return "학교에서 함께 쓰는 프로그램";
            if (Has(s, Parts)) return "윈도우·부품·프린터용";
            return null;
        }

        public static string WhyRemove(string name, bool justMe)
        {
            if (Has(name, Personal)) return "개인이 쓰려고 깐 것으로 보여요";
            if (justMe) return "내 계정에만 깐 것이에요";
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
                Sample(all, "카카오톡 (연습)", "Kakao", false);
                return all;
            }
            const string sub = @"Software\Microsoft\Windows\CurrentVersion\Uninstall";
            Read(all, RegistryHive.CurrentUser, RegistryView.Default, sub, true);
            Read(all, RegistryHive.LocalMachine, RegistryView.Registry64, sub, false);
            Read(all, RegistryHive.LocalMachine, RegistryView.Registry32, sub, false);
            return all.GroupBy(delegate(InstalledApp a) { return a.Name; }).Select(delegate(IGrouping<string, InstalledApp> g) { return g.First(); })
                .OrderBy(delegate(InstalledApp a) { return a.Remove != null ? 0 : a.Keep == null ? 1 : 2; })
                .ThenBy(delegate(InstalledApp a) { return a.Name; }, StringComparer.CurrentCulture).ToList();
        }

        static void Sample(List<InstalledApp> all, string name, string pub, bool me)
        {
            InstalledApp a = new InstalledApp();
            a.Name = name; a.Publisher = pub; a.JustMe = me; a.Date = ""; a.Keep = WhyKeep(name, pub); a.Remove = a.Keep == null ? WhyRemove(name, me) : null;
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
                        i.Remove = i.Keep == null ? WhyRemove(i.Name, me) : null;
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
            File.WriteAllText(Path.Combine(e.Local, "Google", "Chrome", "User Data", "Local State"), "{\"profile\":{\"info_cache\":{\"Default\":{\"user_name\":\"teacher@practice.example\"}}}}");
            Put(e.Local, "Google/DriveFS/123456789012345678901/metadata_sqlite_db", 90000);
            Put(e.Local, "Microsoft/Edge/User Data/Default/History", 48000);
            Put(e.Roaming, "Microsoft/Windows/Recent/평가 계획.xlsx.lnk", 700);
            Put(e.LocalLow, "NPKI/yessign/USER/연습인증서/signPri.key", 1300);
            Put(e.LocalLow, "NPKI/yessign/ca.der", 1100);
            Put(root, "GPKI/Certificate/class2/연습_sig.cer", 1200);
            Put(root, "GPKI/Certificate/class2/연습_sig.key", 1300);
            Put(e.Documents, "인증서 백업/001연습선생님001_sig.cer", 1200);
            Put(root, "GPKI/gpkiapi.conf", 300);
            Put(e.Windows, "System32/kernel.txt", 100);
            Put(e.ProgramFiles, "Hnc/hwp.txt", 100);
            Put(e.Home, "작년 자료 모음/학급 문집.hwp", 250000);
            string d = Path.Combine(root, "D 디스크");
            Put(d, "수업 영상/과학 실험.mp4", 2000000);
            Put(d, "개인 사진.zip", 800000);
            e.OtherDrives.Add(d);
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
