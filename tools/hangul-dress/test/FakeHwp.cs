// 시험용 가짜 한글. 한글이 공개한 이름만 받아 주고(철자가 틀리면 바로 오류), 표·고른 곳·되돌리기를 흉내 내요.
// 진짜 한글이 아니므로 여기서 통과해도 진짜 한글에서 한 번 더 봐야 해요(프로그램 안의 「점검」).
using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;

namespace Fake
{
    public class Look { public string Font = "함초롬바탕"; public int Height = 1000, Spacing = 160, Align = 0, Color = 0, Bold = 0; public Look Copy() { return (Look)MemberwiseClone(); } public override string ToString() { return Font + "/" + Height + "/" + Spacing; } }
    public class Cell { public Look Look = new Look(); public int L = 1, R = 1, T = 1, B = 1, WL = 1, WR = 1, WT = 1, WB = 1, CL, Fill = -1, Middle; public Cell Copy() { Cell c = (Cell)MemberwiseClone(); c.Look = Look.Copy(); return c; } }
    public class Grid { public Cell[,] C; public int Para; public bool Broken; public int Rows { get { return C.GetLength(0); } } public int Cols { get { return C.GetLength(1); } } public Grid(int r, int c) { C = new Cell[r, c]; for (int i = 0; i < r; i++) for (int j = 0; j < c; j++) C[i, j] = new Cell(); } }

    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)] public class PosSet { public int L, P, O; public object Item(string n) { return n == "List" ? L : n == "Para" ? P : O; } }
    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)] public class HSetBox { internal object Owner; internal string Filled; }
    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)]
    public class Ctrl { internal Hwp H; internal int I; public string CtrlID { get { return "tbl"; } } public Ctrl Next { get { return I + 1 < H.Doc.Tables.Count ? new Ctrl { H = H, I = I + 1 } : null; } } public PosSet GetAnchorPos(int t) { return new PosSet { L = 0, P = H.Doc.Tables[I].Para }; } }
    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)]
    public class CharSet
    {
        public HSetBox HSet { get; internal set; }
        public string FaceNameHangul { get; set; } public string FaceNameLatin { get; set; } public string FaceNameHanja { get; set; } public string FaceNameJapanese { get; set; } public string FaceNameOther { get; set; } public string FaceNameSymbol { get; set; } public string FaceNameUser { get; set; }
        public int FontTypeHangul { get; set; } public int FontTypeLatin { get; set; } public int FontTypeHanja { get; set; } public int FontTypeJapanese { get; set; } public int FontTypeOther { get; set; } public int FontTypeSymbol { get; set; } public int FontTypeUser { get; set; }
        public int Height { get; set; } public int Bold { get; set; } public int TextColor { get; set; }
    }
    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)] public class ParaSet { public HSetBox HSet { get; internal set; } public int LineSpacingType { get; set; } public int LineSpacing { get; set; } public int AlignType { get; set; } }
    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)] public class FillSet { public int type { get; set; } public int WinBrushFaceColor { get; set; } public int WinBrushHatchColor { get; set; } public int WinBrushFaceStyle { get; set; } public int WindowsBrush { get; set; } }
    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)]
    public class BorderSet
    {
        public HSetBox HSet { get; internal set; } public FillSet FillAttr { get; internal set; }
        public int BorderTypeLeft { get; set; } public int BorderTypeRight { get; set; } public int BorderTypeTop { get; set; } public int BorderTypeBottom { get; set; }
        public int BorderWidthLeft { get; set; } public int BorderWidthRight { get; set; } public int BorderWidthTop { get; set; } public int BorderWidthBottom { get; set; }
        public int BorderCorlorLeft { get; set; } public int BorderColorRight { get; set; } public int BorderColorTop { get; set; } public int BorderColorBottom { get; set; }
    }
    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)] public class TextSet { public HSetBox HSet { get; internal set; } public string Text { get; set; } }
    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)] public class TableSet { public HSetBox HSet { get; internal set; } public int Rows { get; set; } public int Cols { get; set; } public int WidthType { get; set; } public int HeightType { get; set; } }
    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)]
    public class Params
    {
        public CharSet HCharShape { get; internal set; } public ParaSet HParaShape { get; internal set; } public BorderSet HCellBorderFill { get; internal set; } public TextSet HInsertText { get; internal set; } public TableSet HTableCreation { get; internal set; }
        public Params()
        {
            HCharShape = new CharSet(); HCharShape.HSet = new HSetBox { Owner = HCharShape }; HParaShape = new ParaSet(); HParaShape.HSet = new HSetBox { Owner = HParaShape };
            HCellBorderFill = new BorderSet { FillAttr = new FillSet() }; HCellBorderFill.HSet = new HSetBox { Owner = HCellBorderFill };
            HInsertText = new TextSet(); HInsertText.HSet = new HSetBox { Owner = HInsertText }; HTableCreation = new TableSet(); HTableCreation.HSet = new HSetBox { Owner = HTableCreation };
        }
    }
    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)] public class Action_ { internal Hwp H; public bool Run(string a) { return H.DoRun(a); } public bool GetDefault(string a, HSetBox s) { return H.Get(a, s); } public bool Execute(string a, HSetBox s) { return H.Exec(a, s); } }

    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)]
    public class Document
    {
        internal List<Look> Body = new List<Look> { new Look(), new Look { Height = 1800 }, new Look() }; internal List<Grid> Tables = new List<Grid>(); internal Stack<Document> Past = new Stack<Document>();
        internal int Id; internal string Name = "";
        public int DocumentID { get { return Id; } } public string FullName { get { return Name; } }
        internal void Keep() { Document d = new Document { Body = Body.Select(x => x.Copy()).ToList(), Tables = Tables.Select(CopyGrid).ToList() }; Past.Push(d); }
        static Grid CopyGrid(Grid g) { Grid n = new Grid(g.Rows, g.Cols) { Para = g.Para, Broken = g.Broken }; for (int i = 0; i < g.Rows; i++) for (int j = 0; j < g.Cols; j++) n.C[i, j] = g.C[i, j].Copy(); return n; }
    }
    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)] public class Docs { internal Hwp H; public int Count { get { return H.All.Count; } } public Document Active_XHwpDocument { get { return H.Doc; } } public Document Add(int tab) { Document d = new Document { Id = H.All.Count + 1 }; d.Body = new List<Look> { new Look() }; H.All.Add(d); H.Doc = d; H.Reset(); return d; } }
    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)] public class Win { internal long W; public long WindowHandle { get { return W; } } }
    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)] public class Wins { internal Win A = new Win(); public Win Active_XHwpWindow { get { return A; } } }

    [ComVisible(true), ClassInterface(ClassInterfaceType.AutoDispatch)]
    public class Hwp
    {
        internal List<Document> All = new List<Document>(); internal Document Doc;
        internal int List_, Para, R, Cc, Mode_, Ext; internal HashSet<Cell> Sel = new HashSet<Cell>(); internal int Found = -1;
        public static List<string> Calls = new List<string>();
        public Hwp() { XHwpDocuments = new Docs { H = this }; HAction = new Action_ { H = this }; HParameterSet = new Params(); XHwpWindows = new Wins(); EditMode = 1; Doc = new Document { Id = 1, Name = @"C:\문서\2027 안전교육 계획서.hwpx" }; Doc.Tables.Add(new Grid(4, 3) { Para = 1 }); Doc.Tables.Add(new Grid(2, 5) { Para = 2 }); All.Add(Doc); }
        public Docs XHwpDocuments { get; private set; } public Action_ HAction { get; private set; } public Params HParameterSet { get; private set; } public Wins XHwpWindows { get; private set; }
        public int EditMode { get; set; } public int SelectionMode { get { return Mode_ == 3 ? 19 : Mode_; } }
        public Ctrl HeadCtrl { get { return Doc.Tables.Count > 0 ? new Ctrl { H = this, I = 0 } : null; } }
        public Ctrl ParentCtrl { get { return List_ > 0 ? new Ctrl { H = this, I = List_ / 100 - 1 } : null; } }
        internal void Reset() { List_ = Para = R = Cc = Mode_ = Ext = 0; Sel.Clear(); Found = -1; }
        public void GoCell(int t, int r, int c) { Reset(); R = r; Cc = c; List_ = (t + 1) * 100 + r * Doc.Tables[t].Cols + c; }
        public void PickText() { Mode_ = 1; }
        public PosSet GetPosBySet() { return new PosSet { L = List_, P = Para }; }
        public bool SetPosBySet(PosSet p) { return SetPos(p.L, p.P, p.O); }
        public bool SetPos(int l, int p, int o) { Reset(); List_ = l; Para = p; if (l > 0) { Grid g = Doc.Tables[l / 100 - 1]; R = l % 100 / g.Cols; Cc = l % 100 % g.Cols; } return true; }
        public string FindCtrl() { Found = List_ == 0 ? Doc.Tables.FindIndex(t => t.Para == Para) : -1; if (Found >= 0) Mode_ = 4; return Found >= 0 ? "tbl" : ""; }
        public int HwpLineWidth(string w) { int i = Array.IndexOf(new[] { "0.1mm", "0.12mm", "0.15mm", "0.2mm", "0.25mm", "0.3mm", "0.4mm" }, w); if (i < 0) throw new ArgumentException(w); return i; }
        public int BrushType(string s) { return s == "NullBrush" ? 0 : s == "NullBrush|WinBrush" ? 1 : 99; }
        public int HatchStyle(string s) { return s == "None" ? -1 : 99; }

        Grid G { get { return List_ > 0 ? Doc.Tables[List_ / 100 - 1] : null; } }
        void Move(int r, int c) { int t = List_ / 100 - 1; GoCell(t, r, c); }
        internal bool DoRun(string a)
        {
            Calls.Add(a);
            Grid g = G;
            switch (a)
            {
                case "Cancel": Mode_ = Ext = 0; Sel.Clear(); return true;
                case "SelectAll": if (List_ == 0) Mode_ = 1; return true;
                case "BreakPara": Doc.Body.Add(new Look()); Para++; return true;
                case "Undo": if (Doc.Past.Count == 0) return false; Document d = Doc.Past.Pop(); Doc.Body = d.Body; Doc.Tables = d.Tables; Reset(); return true;
                case "ShapeObjTableSelCell": if (Mode_ != 4 || Found < 0 || Doc.Tables[Found].Broken) return false; GoCell(Found, 0, 0); g = G; Mode_ = 3; Sel.Add(g.C[0, 0]); return true;
            }
            if (g == null) return false;
            switch (a)
            {
                case "TableCellBlock": Mode_ = 3; Ext = 0; Sel.Clear(); Sel.Add(g.C[R, Cc]); return true;
                case "TableCellBlockExtend": if (Mode_ != 3) return false; if (++Ext == 2) foreach (Cell c in g.C) Sel.Add(c); return true;
                case "TableCellBlockRow": Mode_ = 3; Sel.Clear(); for (int j = 0; j < g.Cols; j++) Sel.Add(g.C[R, j]); return true;
                case "TableCellBlockCol": Mode_ = 3; Sel.Clear(); for (int i = 0; i < g.Rows; i++) Sel.Add(g.C[i, Cc]); return true;
                case "TableColPageDown": Move(Math.Min(R + 2, g.Rows - 1), Cc); return true;   // 한 번에 끝까지 못 가는 긴 표 흉내
                case "TableColEnd": Move(R, g.Cols - 1); return true;
                case "TableCellAlignCenterCenter": if (Mode_ != 3) return false; Doc.Keep(); foreach (Cell c in Sel) c.Middle = 1; return true;
            }
            throw new ArgumentException("모르는 이름: " + a);
        }
        IEnumerable<Look> Looks() { return Mode_ == 3 ? Sel.Select(c => c.Look) : Mode_ > 0 && List_ == 0 ? Doc.Body : List_ > 0 ? new List<Look> { G.C[R, Cc].Look } : new List<Look> { Doc.Body[Para] }; }
        static T Same<T>(IEnumerable<T> v, T mixed) { List<T> l = v.Distinct().ToList(); return l.Count == 1 ? l[0] : mixed; }
        const int Mix = int.MinValue;
        internal bool Get(string a, HSetBox s)
        {
            s.Filled = a; List<Look> k = Looks().ToList();
            CharSet c = s.Owner as CharSet; ParaSet p = s.Owner as ParaSet; BorderSet b = s.Owner as BorderSet;
            if (a == "CharShape") { c.FaceNameHangul = Same(k.Select(x => x.Font), null); c.Height = Same(k.Select(x => x.Height), Mix); c.Bold = Same(k.Select(x => x.Bold), Mix); c.TextColor = Same(k.Select(x => x.Color), Mix); return true; }
            if (a == "ParagraphShape") { p.LineSpacing = Same(k.Select(x => x.Spacing), Mix); p.LineSpacingType = Mix; p.AlignType = Same(k.Select(x => x.Align), Mix); return true; }
            if (a == "CellBorder" || a == "CellFill")
            {
                b.BorderTypeLeft = Same(Sel.Select(x => x.L), Mix); b.BorderTypeRight = Same(Sel.Select(x => x.R), Mix); b.BorderTypeTop = Same(Sel.Select(x => x.T), Mix); b.BorderTypeBottom = Same(Sel.Select(x => x.B), Mix);
                b.BorderWidthLeft = b.BorderWidthRight = b.BorderWidthTop = b.BorderWidthBottom = Mix; b.BorderCorlorLeft = Mix;
                int f = Same(Sel.Select(x => x.Fill), Mix); b.FillAttr.type = f == -1 ? 0 : f == Mix ? Mix : 1; b.FillAttr.WinBrushFaceColor = f; return true;
            }
            if (a == "InsertText" || a == "TableCreate") return true;
            throw new ArgumentException("모르는 이름: " + a);
        }
        internal bool Exec(string a, HSetBox s)
        {
            if (s.Filled != a) throw new InvalidOperationException("GetDefault 없이 " + a);
            CharSet c = s.Owner as CharSet; ParaSet p = s.Owner as ParaSet; BorderSet b = s.Owner as BorderSet;
            if (a == "InsertText") return true;
            if (a == "TableCreate") { TableSet t = (TableSet)s.Owner; Doc.Tables.Add(new Grid(t.Rows, t.Cols) { Para = Para }); return true; }
            if (a.StartsWith("Cell") ? Mode_ != 3 : Mode_ == 0) return false;
            Doc.Keep();
            if (a == "CharShape") foreach (Look k in Looks()) { if (c.FaceNameHangul != null) k.Font = c.FaceNameHangul; if (c.Height != Mix) k.Height = c.Height; if (c.Bold != Mix) k.Bold = c.Bold; if (c.TextColor != Mix) k.Color = c.TextColor; }
            if (a == "ParagraphShape") foreach (Look k in Looks()) { if (p.LineSpacing != Mix) k.Spacing = p.LineSpacing; if (p.AlignType != Mix) k.Align = p.AlignType; }
            if (a == "CellBorder") foreach (Cell x in Sel)
            {
                if (b.BorderTypeLeft != Mix) x.L = b.BorderTypeLeft; if (b.BorderTypeRight != Mix) x.R = b.BorderTypeRight; if (b.BorderTypeTop != Mix) x.T = b.BorderTypeTop; if (b.BorderTypeBottom != Mix) x.B = b.BorderTypeBottom;
                if (b.BorderWidthLeft != Mix) x.WL = b.BorderWidthLeft; if (b.BorderWidthRight != Mix) x.WR = b.BorderWidthRight; if (b.BorderWidthTop != Mix) x.WT = b.BorderWidthTop; if (b.BorderWidthBottom != Mix) x.WB = b.BorderWidthBottom; if (b.BorderCorlorLeft != Mix) x.CL = b.BorderCorlorLeft;
            }
            if (a == "CellFill" && b.FillAttr.type != Mix) foreach (Cell x in Sel) x.Fill = b.FillAttr.type == 0 ? -1 : b.FillAttr.WinBrushFaceColor;
            return true;
        }
    }
}
