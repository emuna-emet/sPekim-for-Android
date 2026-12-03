# מייצר את js/books.js – מבנה הספרים (פרקים, דפים, סימנים, סעיפים, משניות) מתוך מאגר אוצריא המקומי.
# אותו חישוב כמו buildUnits בתוסף, כדי שההספקים באפליקציה יהיו זהים לתוסף.
# הרצה: powershell -ExecutionPolicy Bypass -File tools\gen-books.ps1
$ErrorActionPreference = 'Stop'
$db  = "$env:APPDATA\otzaria\books\seforim.db"
$dll = "$env:LOCALAPPDATA\Programs\Otzaria\sqlite3.dll"
$out = Join-Path $PSScriptRoot '..\app\src\main\assets\www\js\books.js'
if (-not ("SqGen" -as [type])) {
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices; using System.Text; using System.Collections.Generic;
public static class SqGen {
  [DllImport(@"$dll", CallingConvention=CallingConvention.Cdecl)] static extern int sqlite3_open_v2(byte[] f, out IntPtr db, int flags, IntPtr vfs);
  [DllImport(@"$dll", CallingConvention=CallingConvention.Cdecl)] static extern int sqlite3_prepare_v2(IntPtr db, byte[] sql, int n, out IntPtr st, IntPtr tail);
  [DllImport(@"$dll", CallingConvention=CallingConvention.Cdecl)] static extern int sqlite3_step(IntPtr st);
  [DllImport(@"$dll", CallingConvention=CallingConvention.Cdecl)] static extern int sqlite3_column_count(IntPtr st);
  [DllImport(@"$dll", CallingConvention=CallingConvention.Cdecl)] static extern IntPtr sqlite3_column_text(IntPtr st, int i);
  [DllImport(@"$dll", CallingConvention=CallingConvention.Cdecl)] static extern int sqlite3_column_bytes(IntPtr st, int i);
  [DllImport(@"$dll", CallingConvention=CallingConvention.Cdecl)] static extern int sqlite3_finalize(IntPtr st);
  static IntPtr db = IntPtr.Zero;
  public static List<string[]> Q(string file, string sql) {
    if (db == IntPtr.Zero && sqlite3_open_v2(Encoding.UTF8.GetBytes(file + "\0"), out db, 1, IntPtr.Zero) != 0) throw new Exception("open");
    IntPtr st; var rows = new List<string[]>();
    if (sqlite3_prepare_v2(db, Encoding.UTF8.GetBytes(sql + "\0"), -1, out st, IntPtr.Zero) != 0) throw new Exception("sql: " + sql);
    int n = sqlite3_column_count(st);
    while (sqlite3_step(st) == 100) { var r = new string[n];
      for (int i = 0; i < n; i++) { IntPtr p = sqlite3_column_text(st, i); int len = sqlite3_column_bytes(st, i); var a = new byte[len]; if (p != IntPtr.Zero) Marshal.Copy(p, a, 0, len); r[i] = Encoding.UTF8.GetString(a); }
      rows.Add(r); }
    sqlite3_finalize(st); return rows;
  }
}
"@
}
function Q($sql) { ,([SqGen]::Q($db, $sql)) }
function Esc($s) { $s.Replace("'", "''") }
$VALS = @(@(400,'ת'),@(300,'ש'),@(200,'ר'),@(100,'ק'),@(90,'צ'),@(80,'פ'),@(70,'ע'),@(60,'ס'),@(50,'נ'),@(40,'מ'),@(30,'ל'),@(20,'כ'),@(10,'י'),@(9,'ט'),@(8,'ח'),@(7,'ז'),@(6,'ו'),@(5,'ה'),@(4,'ד'),@(3,'ג'),@(2,'ב'),@(1,'א'))
function Strip($s) { (($s -replace '<[^>]*>', '') -replace '\s+', ' ').Trim() }

# הספר לפי שם; בבלי – רק מתוך "תלמוד בבלי"
function FindBook($title, $under) {
  $rows = Q "select b.id, b.totalLines, (select group_concat(c.title,'>') from category_closure cc join category c on c.id=cc.ancestorId where cc.descendantId=b.categoryId) from book b where b.title='$(Esc $title)'"
  foreach ($r in $rows) { if (-not $under -or $r[2] -match $under) { return @{ id = [int]$r[0]; lc = [int]$r[1] } } }
  return $null
}
function FlatToc($b) {
  $rows = Q "select t.level, tt.text, l.lineIndex from tocEntry t join tocText tt on tt.id=t.textId join line l on l.id=t.lineId where t.bookId=$($b.id) order by l.lineIndex, t.level"
  $flat = New-Object System.Collections.Generic.List[object]; $last = @{}
  foreach ($r in $rows) {
    $x = [pscustomobject]@{ text = (Strip $r[1]); index = [int]$r[2]; level = [int]$r[0]; path = '' }
    if (-not $x.text) { continue }
    $x.path = (($last.Keys | Where-Object { $_ -lt $x.level } | Sort-Object) | ForEach-Object { $last[$_] }) -join ' > '
    $last[$x.level] = $x.text; foreach ($k in @($last.Keys)) { if ($k -gt $x.level) { $last.Remove($k) } }
    $flat.Add($x)
  }
  return $flat
}
$WORD = @{ ch = 'פרק'; siman = 'סימן'; shaar = 'שער'; tefila = 'תפילה'; daf = 'דף'; amud = 'דף' }
# בדיוק כמו buildUnits בתוסף; לכל יחידה: [תווית, מספר שורות (משניות/סעיפים/הלכות) מתחתיה, נתיב]
function Units($b, $kind) {
  $flat = FlatToc $b; if ($flat.Count -eq 0) { return @() }
  $by = @{}; foreach ($it in $flat) { if (-not $by.ContainsKey($it.level)) { $by[$it.level] = New-Object System.Collections.Generic.List[object] }; $by[$it.level].Add($it) }
  $levels = @($by.Keys | Where-Object { $by[$_].Count -gt 1 } | Sort-Object)
  if ($levels.Count -eq 0) { $levels = @(($by.Keys | Measure-Object -Maximum).Maximum) }
  function WordOf($l) { $w = @{}; foreach ($it in $by[$l]) { $x = $it.text.Split(' ')[0]; $w[$x] = 1 + [int]$w[$x] }
    $top = $w.Keys | Sort-Object { -$w[$_] } | Select-Object -First 1; if ($top -and $w[$top] * 2 -ge $by[$l].Count) { $top } else { '' } }
  $lv = $null; $want = $WORD[$kind]
  if ($want) { foreach ($l in $levels) { if ($null -eq $lv -and (WordOf $l) -eq $want) { $lv = $l } } }
  if ($null -eq $lv) { $deep = @($levels | Where-Object { $by[$_].Count -ge 10 }); $lv = if ($deep.Count) { $deep[-1] } else { $levels[-1] } }
  $seen = @{}; $list = @($by[$lv] | Sort-Object index | Where-Object { if ($seen[$_.index]) { $false } else { $seen[$_.index] = 1; $true } })
  $heads = @{}; foreach ($x in $flat) { $heads[$x.index] = 1 }
  $res = New-Object System.Collections.Generic.List[object]
  for ($i = 0; $i -lt $list.Count; $i++) {
    $x = $list[$i]; $stop = if ($i + 1 -lt $list.Count) { $list[$i + 1].index } else { $b.lc }
    $n = 0; for ($ln = $x.index + 1; $ln -lt $stop; $ln++) { if (-not $heads[$ln]) { $n++ } }
    if ($kind -eq 'daf') { $base = ($x.text -replace '[.:]\s*$', '').Trim()
      if ($res.Count -and $res[$res.Count - 1][0] -eq $base) { $res[$res.Count - 1][1] += $n; continue }
      $res.Add(@($base, $n, $x.path)); continue }
    $res.Add(@($x.text, $n, $x.path))
  }
  return $res
}

$MAS_B = 'ברכות','שבת','עירובין','פסחים','שקלים','יומא','סוכה','ביצה','ראש השנה','תענית','מגילה','מועד קטן','חגיגה','יבמות','כתובות','נדרים','נזיר','סוטה','גיטין','קידושין','בבא קמא','בבא מציעא','בבא בתרא','סנהדרין','מכות','שבועות','עבודה זרה','הוריות','זבחים','מנחות','חולין','בכורות','ערכין','תמורה','כריתות','מעילה','תמיד','נדה'
$MAS_Y = 'ברכות','פאה','דמאי','כלאים','שביעית','תרומות','מעשרות','מעשר שני','חלה','ערלה','בכורים','שבת','עירובין','פסחים','שקלים','יומא','סוכה','ביצה','ראש השנה','תענית','מגילה','מועד קטן','חגיגה','יבמות','כתובות','נדרים','נזיר','סוטה','גיטין','קידושין','בבא קמא','בבא מציעא','בבא בתרא','סנהדרין','מכות','שבועות','עבודה זרה','הוריות','נדה'
$MAS_M = 'ברכות','פאה','דמאי','כלאים','שביעית','תרומות','מעשרות','מעשר שני','חלה','ערלה','ביכורים','שבת','עירובין','פסחים','שקלים','יומא','סוכה','ביצה','ראש השנה','תענית','מגילה','מועד קטן','חגיגה','יבמות','כתובות','נדרים','נזיר','סוטה','גיטין','קידושין','בבא קמא','בבא מציעא','בבא בתרא','סנהדרין','מכות','שבועות','עדיות','עבודה זרה','אבות','הוריות','זבחים','מנחות','חולין','בכורות','ערכין','תמורה','כריתות','מעילה','תמיד','מדות','קינים','כלים','אהלות','נגעים','פרה','טהרות','מקואות','נדה','מכשירין','זבים','טבול יום','ידים','עוקצים'
$jobs = New-Object System.Collections.Generic.List[object]
function Job($key, $title, $kinds, $under, $sect) { $jobs.Add(@{ key = $key; title = $title; kinds = $kinds; under = $under; sect = $sect }) }
foreach ($m in $MAS_B) { Job "בבלי $m" $m @('daf','amud') 'תלמוד בבלי' $null }
foreach ($m in $MAS_Y) { Job "ירושלמי $m" "תלמוד ירושלמי $m" @('ch') $null $null }
foreach ($m in $MAS_M) { Job "משנה $m" "משנה $m" @('ch','para') $null $null }
foreach ($c in 'אורח חיים','יורה דעה','אבן העזר','חושן משפט') { Job "שולחן ערוך $c" "שולחן ערוך, $c" @('siman','para') $null $null; Job "טור $c" 'טור' @('siman') $null $c }
$rambam = Q "select title from book where title like 'משנה תורה, הלכות%'"
foreach ($r in $rambam) { Job ($r[0] -replace '^משנה תורה, ', '') $r[0] @('ch','para') $null $null }
foreach ($t in 'מסילת ישרים','מנורת המאור','שמונה פרקים','תומר דבורה') { Job $t $t @('ch','auto') $null $null }
Job 'חובות הלבבות' 'חובות הלבבות' @('ch','shaar','auto') $null $null
Job 'אורחות צדיקים' 'אורחות צדיקים' @('shaar') $null $null
Job 'פרקי אבות' 'משנה אבות' @('ch','auto') $null $null
Job 'תניא' 'תניא' @('ch') $null $null
Job 'ליקוטי תפילות' 'ליקוטי תפילות' @('tefila') $null $null
Job 'קיצור שולחן ערוך' 'קיצור שלחן ערוך' @('siman') $null $null

$data = [ordered]@{}; $missing = @()
foreach ($j in $jobs) {
  $b = FindBook $j.title $j.under; if (-not $b) { $missing += $j.title; continue }
  $entry = [ordered]@{}
  foreach ($k in $j.kinds) {
    $u = Units $b $(if ($k -eq 'para') { 'para' } else { $k })
    if ($j.sect) { $f = @($u | Where-Object { $_[2] -like "*$($j.sect)*" }); if ($f.Count) { $u = $f } }
    # בטלפון אין עץ – "פרק א" שחוזר בכמה שערים מקבל את שם השער
    $cnt = @{}; foreach ($x in $u) { $cnt[$x[0]] = 1 + [int]$cnt[$x[0]] }
    if (@($cnt.Values | Where-Object { $_ -gt 1 }).Count) {
      foreach ($x in $u) { $segs = $x[2] -split ' > '; $par = $segs[-1]
        if ($segs.Count -gt 1 -and $par) { $par = ($par -split ' - ')[-1].Trim() -replace ';.*$', ''; $x[0] = "$par, $($x[0])" } }
    }
    if ($k -eq 'para') { $entry[$k] = (@($u | ForEach-Object { $_[0] + '~' + $_[1] }) -join '|') }
    else { $entry[$k] = (@($u | ForEach-Object { $_[0] }) -join '|') }
  }
  $data[$j.key] = $entry
}
$json = $data | ConvertTo-Json -Depth 4 -Compress
$hdr = "/* מבנה הספרים – נוצר אוטומטית מתוך מאגר אוצריא (tools/gen-books.ps1). לא לערוך ידנית. */`n"
[IO.File]::WriteAllText($out, $hdr + 'window.BOOKS=' + $json + ';', (New-Object Text.UTF8Encoding $false))
"ספרים: $($data.Count)  חסרים: $($missing -join ', ')  גודל: $((Get-Item $out).Length)"
