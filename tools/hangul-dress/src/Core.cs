// 글매무새 — 알맹이. 켜져 있는 한컴 한글에 이어서 글자와 표 모양을 바꿔요.
// 한글이 공개한 자동화(HwpAutomation) 기능만 써요. 문서를 저장하거나 닫거나 인터넷으로 보내지 않아요.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;

namespace HangulDress
{
    public static class Build { public const string Name = "글매무새"; public const string Version = "0.1"; }

    /// 선생님께 그대로 보여 드려도 되는 말로 된 오류.
    public class Problem : Exception { public Problem(string m) : base(m) { } }

    public enum Scope { Pick, ThisTable, AllTables, Whole }
    public enum Lines { All, Thick, OpenSides, Rows, None }

    public class TextLook
    {
        public string Font;      // null = 그대로
        public double Size;      // 0 = 그대로 (pt)
        public int Spacing;      // 0 = 그대로 (%)
        public int Bold = -1;    // -1 = 그대로
        public int Align = -1;   // 0 양쪽 1 왼쪽 2 오른쪽 3 가운데
        public int Color = -1;   // 0xRRGGBB
        public bool HasChar { get { return Font != null || Size > 0 || Bold >= 0 || Color >= 0; } }
        public bool HasPara { get { return Spacing > 0 || Align >= 0; } }
    }

    public class TableLook
    {
        public bool HasLines;
        public Lines Lines;
        public string Width = "0.12mm";
        public int LineColor = 0;
        public int Head = -1;    // 첫 줄 색, -1 = 그대로
    }

    /// 한 번에 쓰는 꾸러미.
    public class Bundle
    {
        public string Name;
        public TextLook Body = new TextLook(), Cell = new TextLook();
        public TableLook Table = new TableLook();
        public bool Mine;

        static string C(string s) { return (s ?? "").Replace("\t", " ").Replace("\r", " ").Replace("\n", " "); }
        static string D(double d) { return d.ToString(CultureInfo.InvariantCulture); }
        public string Pack()
        {
            return string.Join("\t", new[] { "1", C(Name), C(Body.Font), D(Body.Size), D(Body.Spacing), C(Cell.Font), D(Cell.Size), D(Cell.Spacing),
                Table.HasLines ? ((int)Table.Lines).ToString() : "-1", C(Table.Width), Table.LineColor.ToString(), Table.Head.ToString() });
        }
        public static Bundle Unpack(string line)
        {
            string[] p = line.Split('\t');
            double a, b; int s1, s2, l, c, h;
            if (p.Length != 12 || p[0] != "1" || p[1].Trim() == "") return null;
            NumberStyles n = NumberStyles.Float; CultureInfo i = CultureInfo.InvariantCulture;
            if (!double.TryParse(p[3], n, i, out a) || !int.TryParse(p[4], out s1) || !double.TryParse(p[6], n, i, out b) || !int.TryParse(p[7], out s2)
                || !int.TryParse(p[8], out l) || l < -1 || l > 4 || !int.TryParse(p[10], out c) || !int.TryParse(p[11], out h)) return null;
            return new Bundle
            {
                Name = p[1], Mine = true,
                Body = new TextLook { Font = p[2] == "" ? null : p[2], Size = a, Spacing = s1 },
                Cell = new TextLook { Font = p[5] == "" ? null : p[5], Size = b, Spacing = s2 },
                Table = new TableLook { HasLines = l >= 0, Lines = l >= 0 ? (Lines)l : Lines.All, Width = p[9], LineColor = c, Head = h }
            };
        }

        public static List<Bundle> BuiltIn()
        {
            return new List<Bundle>
            {
                new Bundle { Name = "계획서",
                    Body = new TextLook { Font = "함초롬바탕", Size = 12, Spacing = 160 }, Cell = new TextLook { Font = "함초롬바탕", Size = 11, Spacing = 130 },
                    Table = new TableLook { HasLines = true, Lines = Lines.Thick, Head = 0xE9ECEF } },
                new Bundle { Name = "가정통신문",
                    Body = new TextLook { Font = "맑은 고딕", Size = 12, Spacing = 170 }, Cell = new TextLook { Font = "맑은 고딕", Size = 11, Spacing = 140 },
                    Table = new TableLook { HasLines = true, Lines = Lines.All, LineColor = 0x7A869A, Head = 0xDCE9F9 } },
                new Bundle { Name = "표만 깔끔하게",
                    Cell = new TextLook { Font = "맑은 고딕", Size = 10, Spacing = 130 },
                    Table = new TableLook { HasLines = true, Lines = Lines.OpenSides, LineColor = 0x5B6472, Head = 0xE3F1E6 } }
            };
        }
    }

    public static class Store
    {
        public static string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), Build.Name);
        static string FilePath { get { return Path.Combine(Folder, "꾸러미.txt"); } }
        public static List<Bundle> Load()
        {
            try { return File.Exists(FilePath) ? File.ReadAllLines(FilePath, Encoding.UTF8).Select(Bundle.Unpack).Where(b => b != null).ToList() : new List<Bundle>(); }
            catch (IOException) { return new List<Bundle>(); }
            catch (UnauthorizedAccessException) { return new List<Bundle>(); }
        }
        public static void Save(IEnumerable<Bundle> mine)
        {
            Directory.CreateDirectory(Folder);
            File.WriteAllLines(FilePath, mine.Select(b => b.Pack()).ToArray(), Encoding.UTF8);
        }
    }

    /// 켜져 있는 한글 찾기.
    public static class Finder
    {
        [DllImport("ole32.dll")] static extern int CreateBindCtx(int r, out IBindCtx c);
        [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);

        /// pid: 마지막으로 앞에 있던 한글. 여러 개 켜져 있으면 그것을 골라요.
        public static object Find(int pid)
        {
            IBindCtx ctx; IRunningObjectTable rot; IEnumMoniker en;
            CreateBindCtx(0, out ctx);
            ctx.GetRunningObjectTable(out rot);
            rot.EnumRunning(out en);
            object first = null;
            IMoniker[] one = new IMoniker[1];
            while (en.Next(1, one, IntPtr.Zero) == 0)
            {
                string name;
                try { one[0].GetDisplayName(ctx, null, out name); } catch (Exception) { continue; }
                if (!name.StartsWith("!HwpObject.", StringComparison.OrdinalIgnoreCase)) continue;
                object o;
                try { if (rot.GetObject(one[0], out o) != 0 || o == null) continue; } catch (Exception) { continue; }
                if (first == null) first = o;
                if (pid != 0 && PidOf(o) == pid) return o;
            }
            return first;
        }
        public static IntPtr WindowOf(object hwp)
        {
            try { dynamic h = hwp; return new IntPtr(Convert.ToInt64((object)h.XHwpWindows.Active_XHwpWindow.WindowHandle)); }
            catch (Exception) { return IntPtr.Zero; }
        }
        static int PidOf(object hwp)
        {
            uint p; IntPtr w = WindowOf(hwp);
            if (w == IntPtr.Zero) return 0;
            GetWindowThreadProcessId(w, out p);
            return (int)p;
        }
    }

    public class Done { public int Tables, Skipped; public bool Stopped; }

    /// 한글 한 개와 이야기하는 곳.
    public class Hangul
    {
        readonly dynamic h;
        int count;                       // 이번에 바꾼 횟수 = 되돌릴 횟수
        public Func<bool> Stop = delegate { return false; };
        public Action<int, int> Progress = delegate { };
        public int Count { get { return count; } }

        public Hangul(object hwp) { h = hwp; }

        public static string Explain(Exception e)
        {
            if (e is Problem) return e.Message;
            COMException c = e as COMException;
            if (c != null)
            {
                uint n = unchecked((uint)c.ErrorCode);
                if (n == 0x80010001 || n == 0x8001010A) return "한글이 다른 일을 하고 있어요. 한글에 열려 있는 창(글자 모양, 저장 등)을 닫고 다시 눌러 주세요.";
                if (n == 0x800706BA || n == 0x80010108 || n == 0x800706BE) return "한글과 이어진 줄이 끊겼어요. 한글이 켜져 있는지 봐 주세요.";
            }
            return "한글이 이 일을 받아 주지 않았어요. (" + e.GetType().Name + ": " + e.Message.Split('\n')[0].Trim() + ")";
        }

        // ---- 문서 ----
        public string DocName()
        {
            if (Convert.ToInt32((object)h.XHwpDocuments.Count) == 0) return null;
            string f = Convert.ToString((object)h.XHwpDocuments.Active_XHwpDocument.FullName);
            return string.IsNullOrEmpty(f) ? "새 문서 (아직 저장 안 함)" : Path.GetFileName(f);
        }
        public int DocId()
        {
            if (Convert.ToInt32((object)h.XHwpDocuments.Count) == 0) throw new Problem("한글에 열린 문서가 없어요.");
            return Convert.ToInt32((object)h.XHwpDocuments.Active_XHwpDocument.DocumentID);
        }

        void Ready()
        {
            if (Convert.ToInt32((object)h.XHwpDocuments.Count) == 0) throw new Problem("한글에 열린 문서가 없어요.");
            if (Convert.ToInt32((object)h.EditMode) == 0) throw new Problem("읽기만 할 수 있는 문서예요. 편집할 수 있게 연 다음 눌러 주세요.");
        }

        // ---- 고르기 ----
        bool Run(string act) { return Convert.ToBoolean((object)h.HAction.Run(act)); }
        int Mode() { return Convert.ToInt32((object)h.SelectionMode) & 15; }   // 0 없음, 1·2 글자, 3 칸, 4 개체
        static bool IsTable(dynamic c) { return (object)c != null && Convert.ToString((object)c.CtrlID).Trim() == "tbl"; }
        int Here() { return Convert.ToInt32((object)h.GetPosBySet().Item("List")); }

        List<object> Tables()
        {
            List<object> all = new List<object>();
            dynamic c = h.HeadCtrl;
            while ((object)c != null) { if (IsTable(c)) all.Add((object)c); c = c.Next; }
            return all;
        }

        /// 표의 첫 칸에 들어가요. 못 들어가면 false (그 표는 건너뜀).
        bool Enter(object table)
        {
            dynamic t = table;
            Run("Cancel");
            h.SetPosBySet(t.GetAnchorPos(0));
            h.FindCtrl();
            Run("ShapeObjTableSelCell");
            Run("Cancel");
            return IsTable(h.ParentCtrl);
        }
        bool SelectCells(object table)
        {
            if (!Enter(table)) return false;
            Run("TableCellBlock"); Run("TableCellBlockExtend"); Run("TableCellBlockExtend");
            return Mode() == 3;
        }
        bool SelectEdge(object table, bool row, bool last)
        {
            if (!Enter(table)) return false;
            if (last)
            {
                // 여러 쪽에 걸친 표도 맨 끝까지 내려가요.
                for (int i = 0, was = -1; i < 300 && was != Here(); i++) { was = Here(); Run("TableColPageDown"); }
                Run("TableColEnd");
            }
            Run("TableCellBlock");
            Run(row ? "TableCellBlockRow" : "TableCellBlockCol");
            return Mode() == 3;
        }

        // ---- 바꾸기 (고른 곳에 바로) ----
        void Execute(string act, dynamic pset)
        {
            if (!Convert.ToBoolean((object)h.HAction.Execute(act, pset.HSet))) throw new Problem("한글이 바꾸지 못했어요. 문서가 잠겨 있거나 고른 곳이 없는지 봐 주세요.");
            count++;
        }
        static int Bgr(int rgb) { return ((rgb & 255) << 16) | (rgb & 0xFF00) | ((rgb >> 16) & 255); }

        void Letters(TextLook k)
        {
            if (k.HasChar)
            {
                dynamic p = h.HParameterSet.HCharShape;
                h.HAction.GetDefault("CharShape", p.HSet);
                if (k.Font != null)
                {
                    p.FaceNameHangul = k.Font; p.FontTypeHangul = 1;
                    p.FaceNameLatin = k.Font; p.FontTypeLatin = 1;
                    p.FaceNameHanja = k.Font; p.FontTypeHanja = 1;
                    p.FaceNameJapanese = k.Font; p.FontTypeJapanese = 1;
                    p.FaceNameOther = k.Font; p.FontTypeOther = 1;
                    p.FaceNameSymbol = k.Font; p.FontTypeSymbol = 1;
                    p.FaceNameUser = k.Font; p.FontTypeUser = 1;
                }
                if (k.Size > 0) p.Height = (int)Math.Round(k.Size * 100);
                if (k.Bold >= 0) p.Bold = k.Bold;
                if (k.Color >= 0) p.TextColor = Bgr(k.Color);
                Execute("CharShape", p);
            }
            if (k.HasPara)
            {
                dynamic p = h.HParameterSet.HParaShape;
                h.HAction.GetDefault("ParagraphShape", p.HSet);
                if (k.Spacing > 0) { p.LineSpacingType = 0; p.LineSpacing = k.Spacing; }
                if (k.Align >= 0) p.AlignType = k.Align;
                Execute("ParagraphShape", p);
            }
        }

        void Border(string sides, bool on, string width, int color)
        {
            dynamic p = h.HParameterSet.HCellBorderFill;
            h.HAction.GetDefault("CellBorder", p.HSet);
            int type = on ? 1 : 0, w = Convert.ToInt32((object)h.HwpLineWidth(width)), c = Bgr(color);
            if (sides.Contains("L")) { p.BorderTypeLeft = type; if (on) { p.BorderWidthLeft = w; LeftColor(p, c); } }
            if (sides.Contains("R")) { p.BorderTypeRight = type; if (on) { p.BorderWidthRight = w; p.BorderColorRight = c; } }
            if (sides.Contains("T")) { p.BorderTypeTop = type; if (on) { p.BorderWidthTop = w; p.BorderColorTop = c; } }
            if (sides.Contains("B")) { p.BorderTypeBottom = type; if (on) { p.BorderWidthBottom = w; p.BorderColorBottom = c; } }
            Execute("CellBorder", p);
        }
        // 한글 자동화의 왼쪽 선 색 이름은 철자가 틀린 채로 공개돼 있어요(BorderCorlorLeft). 바른 철자도 시도해요.
        static void LeftColor(dynamic p, int c)
        {
            try { p.BorderCorlorLeft = c; } catch (Exception) { p.BorderColorLeft = c; }
        }

        /// rgb -1 = 색 없애기
        void Fill(int rgb)
        {
            dynamic p = h.HParameterSet.HCellBorderFill;
            h.HAction.GetDefault("CellFill", p.HSet);
            if (rgb < 0)
            {
                p.FillAttr.type = h.BrushType("NullBrush");
                p.FillAttr.WindowsBrush = 0;
            }
            else
            {
                p.FillAttr.type = h.BrushType("NullBrush|WinBrush");
                p.FillAttr.WinBrushFaceColor = Bgr(rgb);
                p.FillAttr.WinBrushHatchColor = Bgr(0x999999);
                p.FillAttr.WinBrushFaceStyle = h.HatchStyle("None");
                p.FillAttr.WindowsBrush = 1;
            }
            Execute("CellFill", p);
        }

        // ---- 어디에 ----
        Done Each(Scope s, Action pick, Action body, Func<object, bool> table)
        {
            Ready();
            count = 0;
            Done d = new Done();
            if (s == Scope.Pick) { pick(); return d; }
            dynamic back = h.GetPosBySet();
            List<object> list;
            if (s == Scope.ThisTable)
            {
                dynamic t = h.ParentCtrl;
                if (!IsTable(t)) throw new Problem("표 안을 한 번 누른 다음 다시 눌러 주세요.");
                list = new List<object> { (object)t };
            }
            else
            {
                list = Tables();
                if (s == Scope.AllTables && list.Count == 0) throw new Problem("이 문서에는 표가 없어요.");
            }
            try
            {
                if (s == Scope.Whole && body != null)
                {
                    Run("Cancel"); h.SetPos(0, 0, 0); Run("SelectAll");
                    body();
                }
                for (int i = 0; i < list.Count; i++)
                {
                    if (Stop()) { d.Stopped = true; break; }
                    Progress(i + 1, list.Count);
                    if (table(list[i])) d.Tables++; else d.Skipped++;
                }
            }
            finally { Run("Cancel"); h.SetPosBySet(back); }
            return d;
        }

        void NeedPick() { int m = Mode(); if (m < 1 || m > 3) throw new Problem("바꿀 글자나 칸을 먼저 끌어서 골라 주세요."); }
        void PickCells()
        {
            if (Mode() == 3) return;
            if (!IsTable(h.ParentCtrl)) throw new Problem("표 안의 칸을 먼저 골라 주세요.");
            Run("Cancel"); Run("TableCellBlock");
        }

        public Done Text(Scope s, TextLook k)
        {
            return Each(s, delegate { NeedPick(); Letters(k); }, delegate { Letters(k); },
                delegate(object t) { if (!SelectCells(t)) return false; Letters(k); return true; });
        }

        public Done Table(Scope s, TableLook k)
        {
            return Each(s, delegate
            {
                if (k.HasLines && (k.Lines == Lines.Thick || k.Lines == Lines.OpenSides)) throw new Problem("이 선 모양은 표 전체에 쓰는 거예요. 위에서 「이 표」를 골라 주세요.");
                PickCells();
                if (k.HasLines) AllLines(k);
                if (k.Head >= 0) Fill(k.Head);
            }, null, delegate(object t) { return Dress(t, k); });
        }

        public Done Color(Scope s, int rgb, bool headOnly)
        {
            return Each(s, delegate { PickCells(); Fill(rgb); }, null, delegate(object t)
            {
                if (!(headOnly ? SelectEdge(t, true, false) : SelectCells(t))) return false;
                Fill(rgb); return true;
            });
        }

        /// 칸 안에서 가로·세로 모두 가운데
        public Done Middle(Scope s)
        {
            Action a = delegate { if (!Run("TableCellAlignCenterCenter")) throw new Problem("칸 가운데로 옮기지 못했어요."); count++; };
            return Each(s, delegate { PickCells(); a(); }, null, delegate(object t) { if (!SelectCells(t)) return false; a(); return true; });
        }

        public Done Use(Scope s, Bundle b)
        {
            if (!b.Body.HasChar && !b.Body.HasPara && s == Scope.Pick) throw new Problem("이 꾸러미는 표에 쓰는 거예요. 「이 표」나 「모든 표」를 골라 주세요.");
            return Each(s, delegate { NeedPick(); Letters(b.Body); }, delegate { Letters(b.Body); }, delegate(object t)
            {
                if (!SelectCells(t)) return false;
                Letters(b.Cell);
                return Dress(t, b.Table);
            });
        }

        void AllLines(TableLook k)
        {
            if (k.Lines == Lines.None) Border("LRTB", false, k.Width, k.LineColor);
            else if (k.Lines == Lines.Rows) { Border("LR", false, k.Width, k.LineColor); Border("TB", true, k.Width, k.LineColor); }
            else Border("LRTB", true, k.Width, k.LineColor);
        }
        bool Dress(object t, TableLook k)
        {
            if (!SelectCells(t)) return false;
            if (k.HasLines)
            {
                AllLines(k);
                if (k.Lines == Lines.Thick || k.Lines == Lines.OpenSides)
                {
                    bool on = k.Lines == Lines.Thick;
                    if (on)
                    {
                        if (!SelectEdge(t, true, false)) return false; Border("T", true, "0.4mm", k.LineColor);
                        if (!SelectEdge(t, true, true)) return false; Border("B", true, "0.4mm", k.LineColor);
                    }
                    if (!SelectEdge(t, false, false)) return false; Border("L", on, "0.4mm", k.LineColor);
                    if (!SelectEdge(t, false, true)) return false; Border("R", on, "0.4mm", k.LineColor);
                }
            }
            if (k.Head >= 0) { if (!SelectEdge(t, true, false)) return false; Fill(k.Head); }
            return true;
        }

        public void Undo(int times, int docId)
        {
            Ready();
            if (DocId() != docId) throw new Problem("아까 바꾼 문서가 아니에요. 그 문서를 앞으로 꺼낸 다음 눌러 주세요.");
            for (int i = 0; i < times; i++) if (!Run("Undo")) throw new Problem("한글이 더 되돌리지 못했어요.");
        }

        // ---- 점검: 새 문서를 하나 만들어 단추마다 해 보고, 정말 바뀌었는지 한글에 되물어요. 쓰던 문서는 건드리지 않아요. ----
        public List<string> Check()
        {
            List<string> log = new List<string>();
            int before = Convert.ToInt32((object)h.XHwpDocuments.Count) == 0 ? int.MinValue : DocId();
            h.XHwpDocuments.Add(1);
            if (DocId() == before) throw new Problem("점검할 새 문서를 열지 못해서 그만두었어요. 쓰던 문서는 그대로예요.");
            int mine = DocId();
            dynamic it = h.HParameterSet.HInsertText;
            h.HAction.GetDefault("InsertText", it.HSet);
            it.Text = "글매무새 점검 문서예요. 다 보셨으면 저장하지 않고 닫으세요.";
            h.HAction.Execute("InsertText", it.HSet);
            Run("BreakPara");
            dynamic tc = h.HParameterSet.HTableCreation;
            h.HAction.GetDefault("TableCreate", tc.HSet);
            tc.Rows = 3; tc.Cols = 3; tc.WidthType = 0; tc.HeightType = 0;
            h.HAction.Execute("TableCreate", tc.HSet);
            Run("Cancel"); h.SetPos(0, 0, 0);
            List<object> ts = Tables();
            log.Add(Mark(ts.Count == 1) + "표 찾기");
            if (ts.Count != 1) return log;
            object t = ts[0];

            Action<string, Func<bool>> test = delegate(string name, Func<bool> f)
            {
                if (DocId() != mine) throw new Problem("점검하는 동안 다른 문서가 앞으로 나와서 멈췄어요.");
                try { log.Add(Mark(f()) + name); } catch (Problem) { throw; } catch (Exception e) { log.Add("✕ " + name + " — " + e.GetType().Name + ": " + e.Message.Split('\n')[0].Trim()); }
            };
            Func<string> body = delegate { Run("Cancel"); h.SetPos(0, 0, 0); return ReadText(); };
            Func<string> cells = delegate { SelectCells(t); string r = ReadText(); Run("Cancel"); return r; };
            test("문서 전체 글꼴·크기·줄 간격 (본문)", delegate { Text(Scope.Whole, new TextLook { Font = "맑은 고딕", Size = 13, Spacing = 180 }); return body() == "맑은 고딕/1300/180"; });
            test("문서 전체 글꼴·크기·줄 간격 (표 안)", delegate { return cells() == "맑은 고딕/1300/180"; });
            test("표 안 글자만", delegate { Text(Scope.AllTables, new TextLook { Font = "굴림", Size = 10, Spacing = 130 }); return cells() == "굴림/1000/130" && body() == "맑은 고딕/1300/180"; });
            test("선 없애기", delegate { Table(Scope.AllTables, new TableLook { HasLines = true, Lines = Lines.None }); SelectCells(t); return ReadLine("L") == 0 && ReadLine("T") == 0; });
            test("표 선 모두", delegate { Table(Scope.AllTables, new TableLook { HasLines = true, Lines = Lines.All }); SelectCells(t); return ReadLine("L") == 1 && ReadLine("T") == 1; });
            test("양옆 트기", delegate { Table(Scope.AllTables, new TableLook { HasLines = true, Lines = Lines.OpenSides }); bool a = SelectEdge(t, false, false) && ReadLine("L") == 0; return SelectEdge(t, false, true) && ReadLine("R") == 0 && ReadLine("T") == 1 && a; });
            test("첫 줄 색", delegate { Color(Scope.AllTables, 0xDCE9F9, true); SelectEdge(t, true, false); int a = ReadFill(); SelectEdge(t, true, true); return a == Bgr(0xDCE9F9) && ReadFill() != a; });
            test("색 없애기", delegate { Color(Scope.AllTables, -1, false); SelectEdge(t, true, false); return ReadFill() != Bgr(0xDCE9F9); });
            test("되돌리기", delegate { Undo(count, mine); SelectEdge(t, true, false); return ReadFill() == Bgr(0xDCE9F9); });
            Run("Cancel"); h.SetPos(0, 0, 0);
            return log;
        }
        static string Mark(bool ok) { return ok ? "○ " : "✕ "; }
        string ReadText()
        {
            dynamic c = h.HParameterSet.HCharShape; h.HAction.GetDefault("CharShape", c.HSet);
            dynamic p = h.HParameterSet.HParaShape; h.HAction.GetDefault("ParagraphShape", p.HSet);
            return Convert.ToString((object)c.FaceNameHangul) + "/" + Convert.ToString((object)c.Height) + "/" + Convert.ToString((object)p.LineSpacing);
        }
        int ReadLine(string side)
        {
            dynamic p = h.HParameterSet.HCellBorderFill; h.HAction.GetDefault("CellBorder", p.HSet);
            return Convert.ToInt32(side == "L" ? (object)p.BorderTypeLeft : side == "R" ? (object)p.BorderTypeRight : (object)p.BorderTypeTop);
        }
        int ReadFill()
        {
            dynamic p = h.HParameterSet.HCellBorderFill; h.HAction.GetDefault("CellFill", p.HSet);
            if (Convert.ToInt32((object)p.FillAttr.type) == Convert.ToInt32((object)h.BrushType("NullBrush"))) return -1;
            return unchecked((int)Convert.ToInt64((object)p.FillAttr.WinBrushFaceColor));
        }
    }
}
