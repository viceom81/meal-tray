// 가짜 한글로 단추마다 시험해요. 윈도우에서는 「따로 켜진 프로그램」으로 띄운 가짜 한글에 진짜로 이어 보기까지 해요(--com).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Threading;
using Fake;
using HangulDress;

public static class SelfTest
{
    static int good, bad;
    static void Ok(bool c, string what) { if (c) good++; else { bad++; Console.WriteLine("실패: " + what); } }
    static string Says(Action a) { try { a(); return ""; } catch (Problem p) { return p.Message; } }
    [DllImport("ole32.dll")] static extern int GetRunningObjectTable(int r, out IRunningObjectTable t);
    [DllImport("ole32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode)] static extern int CreateItemMoniker(string d, string i, out IMoniker m);

    [STAThread]
    public static int Main(string[] a)
    {
        Console.OutputEncoding = System.Text.Encoding.UTF8;
        if (a.Length > 0 && a[0] == "--serve") return Serve();
        if (a.Length > 0 && a[0] == "--com") return Com();

        Hwp f = new Hwp(); Hangul h = new Hangul(f);
        Document d = f.Doc;
        Ok(h.DocName() == "2027 안전교육 계획서.hwpx", "문서 이름");
        TextLook font = new TextLook { Font = "굴림" };
        Ok(Says(() => h.Text(Scope.Pick, font)).Contains("골라"), "고르지 않으면 바꾸지 않는다");
        Ok(d.Past.Count == 0, "그때 문서는 그대로");
        Ok(Says(() => h.Text(Scope.ThisTable, font)).Contains("표 안"), "표 밖에서 「이 표」");

        h.Text(Scope.Whole, font);
        Ok(d.Body.All(x => x.Font == "굴림") && d.Tables.All(t => t.C.Cast<Cell>().All(c => c.Look.Font == "굴림")), "문서 전체 글꼴은 표 안까지");
        Ok(d.Body[1].Height == 1800, "글꼴만 바꾸면 제목 크기는 그대로");
        Ok(h.Count == 3, "되돌릴 횟수 " + h.Count);
        h.Undo(h.Count, h.DocId());
        Ok(d.Body.All(x => x.Font == "함초롬바탕") && d.Tables[1].C[1, 4].Look.Font == "함초롬바탕", "한 번에 되돌리기");

        h.Text(Scope.AllTables, new TextLook { Size = 10.5, Spacing = 130, Align = 3, Bold = 1, Color = 0x102030 });
        Look k = d.Tables[1].C[1, 4].Look;
        Ok(k.Height == 1050 && k.Spacing == 130 && k.Align == 3 && k.Bold == 1 && k.Color == 0x302010, "표 글자 모양");
        Ok(d.Body[0].Height == 1000 && d.Body[0].Spacing == 160, "표만 바꾸면 본문은 그대로");

        f.GoCell(0, 2, 1);
        h.Text(Scope.ThisTable, new TextLook { Size = 9 });
        Ok(d.Tables[0].C.Cast<Cell>().All(c => c.Look.Height == 900) && d.Tables[1].C[0, 0].Look.Height == 1050, "이 표만");
        Ok(f.R == 2 && f.Cc == 1 && f.SelectionMode == 0, "커서가 있던 칸으로 돌아온다");

        h.Table(Scope.AllTables, new TableLook { HasLines = true, Lines = Lines.Thick, Head = 0xDCE9F9, LineColor = 0xFF0000 });
        Grid g = d.Tables[0];
        Ok(g.C[0, 1].WT == 6 && g.C[3, 1].WB == 6 && g.C[2, 0].WL == 6 && g.C[2, 2].WR == 6, "바깥만 굵게");
        Ok(g.C[1, 1].WT == 1 && g.C[1, 1].WL == 1 && g.C[0, 0].WB == 1 && g.C[3, 2].WL == 1, "안쪽은 얇게");
        Ok(g.C[1, 1].CL == 0x0000FF, "선 색");
        Ok(g.C[0, 2].Fill == 0xF9E9DC && g.C[1, 0].Fill == -1, "첫 줄만 색");
        h.Table(Scope.AllTables, new TableLook { HasLines = true, Lines = Lines.OpenSides });
        Ok(g.C[1, 0].L == 0 && g.C[1, 2].R == 0 && g.C[1, 0].R == 1 && g.C[1, 0].T == 1 && g.C[3, 0].L == 0, "양옆 트기");
        h.Table(Scope.AllTables, new TableLook { HasLines = true, Lines = Lines.Rows });
        Ok(g.C.Cast<Cell>().All(c => c.L == 0 && c.R == 0 && c.T == 1 && c.B == 1), "가로줄만");
        h.Table(Scope.AllTables, new TableLook { HasLines = true, Lines = Lines.None });
        Ok(g.C.Cast<Cell>().All(c => c.L + c.R + c.T + c.B == 0), "선 없애기");
        h.Color(Scope.AllTables, 0x112233, false); Ok(g.C.Cast<Cell>().All(c => c.Fill == 0x332211), "칸 모두 색");
        h.Color(Scope.AllTables, -1, false); Ok(g.C.Cast<Cell>().All(c => c.Fill == -1), "색 없애기");
        h.Middle(Scope.Whole); Ok(d.Tables.All(t => t.C.Cast<Cell>().All(c => c.Middle == 1)), "칸 가운데");

        f.GoCell(1, 1, 3);
        h.Color(Scope.Pick, 0xFFFFFF, false);
        Ok(d.Tables[1].C[1, 3].Fill == 0xFFFFFF && d.Tables[1].C[1, 2].Fill == -1, "고르지 않고 칸 안에 있으면 그 칸만");
        Ok(Says(() => h.Table(Scope.Pick, new TableLook { HasLines = true, Lines = Lines.Thick })).Contains("이 표"), "고른 곳에는 바깥 굵게를 안 쓴다");

        f.Reset(); f.PickText(); h.Text(Scope.Pick, new TextLook { Bold = 1 });
        Ok(d.Body[0].Bold == 1 && f.SelectionMode == 1, "고른 글자를 바꾼 뒤에도 고른 채로");

        d.Tables[0].Broken = true;
        int bodyCount = d.Past.Count;
        Done r = h.Text(Scope.AllTables, new TextLook { Size = 20 });
        Ok(r.Skipped == 1 && r.Tables == 1 && d.Body[0].Height == 1000 && d.Past.Count == bodyCount + 1, "못 들어가는 표는 건너뛰고 본문을 잘못 바꾸지 않는다");
        d.Tables[0].Broken = false;
        h.Stop = () => true; r = h.Text(Scope.AllTables, new TextLook { Size = 21 }); Ok(r.Stopped && r.Tables == 0, "멈추기"); h.Stop = () => false;

        foreach (Bundle b in Bundle.BuiltIn())
        {
            h.Use(Scope.Whole, b);
            Ok(g.C[2, 1].Look.Font == b.Cell.Font && g.C[2, 1].Look.Height == b.Cell.Size * 100 && g.C[0, 0].Fill != -1, "꾸러미 " + b.Name);
            if (b.Body.Font != null) Ok(d.Body[0].Font == b.Body.Font && d.Body[0].Spacing == b.Body.Spacing, "꾸러미 본문 " + b.Name);
            Bundle c = Bundle.Unpack(b.Pack()); Ok(c != null && c.Pack() == b.Pack(), "꾸러미 저장했다 읽기");
        }
        Ok(Bundle.Unpack("깨진 줄") == null && Bundle.Unpack("") == null, "깨진 꾸러미는 버린다");

        f.EditMode = 0; Ok(Says(() => h.Text(Scope.Whole, font)).Contains("읽기만"), "읽기 전용 문서"); f.EditMode = 1;
        int id = h.DocId(); int was = d.Past.Count;
        List<string> log = h.Check();
        Ok(log.Count == 10 && log.All(x => x.StartsWith("○")), "점검: " + string.Join(" | ", log));
        Ok(d.Past.Count == was && h.DocId() != id, "점검은 쓰던 문서를 안 건드린다");
        Ok(Says(() => h.Undo(1, id)).Contains("아까"), "다른 문서에서는 되돌리지 않는다");
        Console.WriteLine("알맹이 시험 통과 " + good + " · 실패 " + bad);
        return bad == 0 ? 0 : 1;
    }

    static int Serve()
    {
        IRunningObjectTable t; IMoniker m;
        GetRunningObjectTable(0, out t); CreateItemMoniker("!", "HwpObject.120.1", out m);
        int id = t.Register(1, new Hwp(), m);
        Console.WriteLine("ready");
        DateTime end = DateTime.Now.AddSeconds(60);
        while (DateTime.Now < end) { System.Windows.Forms.Application.DoEvents(); Thread.Sleep(5); }
        t.Revoke(id);
        return 0;
    }
    static int Com()
    {
        Ok(Finder.Find(0) == null, "켜기 전에는 없다");
        Process p = Process.Start(new ProcessStartInfo(System.Reflection.Assembly.GetExecutingAssembly().Location, "--serve") { UseShellExecute = false, RedirectStandardOutput = true });
        try
        {
            p.StandardOutput.ReadLine();
            object o = Finder.Find(0);
            Ok(o != null, "켜진 프로그램을 찾는다");
            if (o != null)
            {
                Ok(Marshal.IsComObject(o), "다른 프로그램과 진짜로 이어졌다");
                List<string> log = new Hangul(o).Check();
                foreach (string s in log) Console.WriteLine(s);
                Ok(log.Count == 10 && log.All(x => x.StartsWith("○")), "이어진 채로 점검");
            }
        }
        finally { p.Kill(); p.WaitForExit(); }
        Console.WriteLine("잇기 시험 통과 " + good + " · 실패 " + bad);
        return bad == 0 ? 0 : 1;
    }
}
