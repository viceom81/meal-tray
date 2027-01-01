// 화면을 윈도우에서 실제로 띄워 눌러 보고 그림으로 남겨요. 한글 자리에는 가짜 한글을 넣어요.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Threading;
using Fake;
using HangulDress;

public static class Shots
{
    static int good, bad;
    static void Ok(bool c, string what) { if (c) good++; else { bad++; Console.WriteLine("실패: " + what); } }

    [STAThread]
    public static int Main(string[] a)
    {
        Console.OutputEncoding = System.Text.Encoding.UTF8;
        string dir = Path.GetFullPath(a[0]); Directory.CreateDirectory(dir);
        Store.Folder = Path.Combine(dir, "store");
        Hwp f = new Hwp(); Document d = f.Doc; bool on = false;
        Application app = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
        app.DispatcherUnhandledException += delegate(object o, DispatcherUnhandledExceptionEventArgs e) { Console.WriteLine("화면 오류: " + e.Exception); e.Handled = true; bad++; app.Shutdown(); };
        MainWindow w = null;
        Action<string> snap = n => w.Snap(Path.Combine(dir, n + ".png"));
        List<Action> s = new List<Action>
        {
            () => { w = new MainWindow(p => on ? f : null); w.Show(); },
            () => { Ok(w.DocLine.Contains("열어"), "한글이 없을 때: " + w.DocLine); w.Press("FontGo"); },
            () => { Ok(w.Said.Contains("찾지 못했어요"), "한글 없이 누르면: " + w.Said); snap("0-한글없음"); on = true; w.Press("FontGo"); },
            () => { Ok(w.Said.Contains("골라 주세요") && d.Past.Count == 0, "고르지 않고 누르면: " + w.Said); w.Choose("S3"); w.Press("AllGo"); },
            () => { Ok(w.SheetOpen && w.SheetWords.Contains("제목"), "전체 크기는 먼저 묻는다"); snap("3-묻기"); w.Press("SheetNo"); },
            () => { Ok(!w.SheetOpen && d.Past.Count == 0, "그만두면 그대로"); w.Press("AllGo"); w.Press("SheetOk"); },
            () => { Ok(d.Body.All(x => x.Height == 1200) && d.Tables[1].C[1, 1].Look.Height == 1200 && w.Said.Contains("표 2개"), "문서 전체: " + w.Said); },
            () => { Ok(w.DocLine.Contains("안전교육"), "문서 이름: " + w.DocLine); snap("1-글자"); System.Windows.Controls.ComboBox c = (System.Windows.Controls.ComboBox)((FrameworkElement)w.Content).FindName("FontBox"); c.IsDropDownOpen = true; w.UpdateLayout(); Ok(c.IsDropDownOpen && c.ItemContainerGenerator.ContainerFromIndex(1) != null, "글꼴 목록이 펼쳐진다"); c.SelectedIndex = 2; c.IsDropDownOpen = false; w.Press("UndoGo"); },
            () => { if (w.SheetOpen) w.Press("SheetOk"); },
            () => { Ok(d.Body[1].Height == 1800 && w.Said.Contains("되돌렸어요"), "되돌리기: " + w.Said); w.Type("SizeBox", "가나"); w.Press("SizeGo"); },
            () => { Ok(w.Said.Contains("1에서 200"), "잘못 적은 크기"); w.Type("SizeBox", "12"); w.Press("SizeUp"); w.Choose("T1"); w.Choose("S2"); w.ChooseTile("LineRow", 1); w.ChooseTile("FillRow", 1); w.Press("LineGo"); },
            () => { Ok(d.Tables[0].C[0, 0].WT == 6 && d.Tables[1].C[1, 4].WR == 6, "바깥 굵게: " + w.Said); w.Press("FillHead"); },
            () => { Ok(d.Tables[0].C[0, 0].Fill == 0xF9E9DC && d.Tables[0].C[1, 0].Fill == -1, "첫 줄 색: " + w.Said); snap("2-표"); w.Choose("T2"); w.Type("MineName", "우리 반 안내장"); w.Press("SaveMine"); },
            () => { Ok(Store.Load().Count == 1 && Store.Load()[0].Body.Size == 13 && Store.Load()[0].Body.Font == "맑은 고딕", "내 꾸러미 저장"); snap("4-한번에"); w.Use(w.Mine[0]); },
            () => { Ok(d.Tables[1].C[0, 0].Look.Height == 1300 && d.Body[0].Height == 1000, "내 꾸러미로 표만: " + w.Said); w.Press("CheckGo"); },
            () => { w.Press("SheetOk"); },
            () => { Ok(w.SheetWords.Contains("모두 잘 돼요"), "점검: " + w.SheetWords); snap("5-점검"); w.Press("SheetNo"); w.Close(); }
        };
        int i = 0, waited = 0;
        DispatcherTimer t = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(600) };
        t.Tick += delegate { if (w != null && w.Busy && ++waited < 60) return; waited = 0; if (i >= s.Count) { t.Stop(); app.Shutdown(); return; } s[i++](); };
        t.Start(); app.Run();
        Ok(i == s.Count, "끝까지 눌러 봄");
        Console.WriteLine("화면 시험 통과 " + good + " · 실패 " + bad);
        return bad == 0 ? 0 : 1;
    }
}
