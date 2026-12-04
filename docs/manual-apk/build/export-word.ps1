param(
  [Parameter(Mandatory = $true)][string]$HtmlPath,
  [Parameter(Mandatory = $true)][string]$DocxPath,
  [Parameter(Mandatory = $true)][string]$PdfPath,
  [Parameter(Mandatory = $true)][string]$LogPath
)

$ErrorActionPreference = 'Stop'
$word = $null
$doc = $null

function Write-Log([string]$message) {
  $line = "{0} {1}" -f (Get-Date -Format 'HH:mm:ss'), $message
  Add-Content -Path $LogPath -Value $line -Encoding UTF8
}

try {
  Write-Log "Iniciando Word"
  $word = New-Object -ComObject Word.Application
  $word.Visible = $true
  $word.DisplayAlerts = 0
  $word.Options.PrintBackgrounds = $true
  $word.Options.UpdateFieldsAtPrint = $true

  Write-Log "Abriendo HTML: $HtmlPath"
  $doc = $word.Documents.Open([string]$HtmlPath, $false, $false, $false)
  Write-Log "Documento abierto: $($doc.Paragraphs.Count) parrafos, $($doc.Tables.Count) tablas"

  # Tamano A4 y margenes
  $setup = $doc.PageSetup
  $setup.PageWidth = $word.CentimetersToPoints(21.0)
  $setup.PageHeight = $word.CentimetersToPoints(29.7)
  $setup.TopMargin = $word.CentimetersToPoints(2.0)
  $setup.BottomMargin = $word.CentimetersToPoints(2.0)
  $setup.LeftMargin = $word.CentimetersToPoints(2.1)
  $setup.RightMargin = $word.CentimetersToPoints(2.1)
  $setup.HeaderDistance = $word.CentimetersToPoints(1.0)
  $setup.FooterDistance = $word.CentimetersToPoints(1.0)

  # Cada titulo de parte empieza en pagina nueva
  $paragraphCount = $doc.Paragraphs.Count
  for ($i = 1; $i -le $paragraphCount; $i++) {
    $paragraph = $doc.Paragraphs.Item($i)
    if ($paragraph.OutlineLevel -eq 1) {
      $paragraph.PageBreakBefore = $true
      $paragraph.KeepWithNext = $true
    } elseif ($paragraph.OutlineLevel -eq 2) {
      $paragraph.KeepWithNext = $true
    }
  }
  Write-Log "Saltos de pagina aplicados"

  # Tablas: ancho completo, filas sin cortes y celdas compactas
  foreach ($table in $doc.Tables) {
    $table.AutoFitBehavior(2)
    $table.PreferredWidthType = 2
    $table.PreferredWidth = 100
    $table.Rows.Item(1).HeadingFormat = -1
    foreach ($row in $table.Rows) {
      $row.AllowBreakAcrossPages = $false
      $row.HeightRule = 0
    }
    foreach ($cell in $table.Range.Cells) {
      $cell.Range.ParagraphFormat.SpaceBefore = 0
      $cell.Range.ParagraphFormat.SpaceAfter = 0
      $cell.Range.ParagraphFormat.LineSpacingRule = 0
    }
  }
  Write-Log "Tablas ajustadas"

  # Titulo de la seccion Contenido
  $range = $doc.Content
  $range.Find.ClearFormatting()
  $range.Find.Text = '[[TOC_TITLE]]'
  $range.Find.Forward = $true
  $range.Find.Wrap = 0
  if ($range.Find.Execute()) {
    $range.Text = 'Contenido'
    $titleParagraph = $range.Paragraphs.Item(1)
    $titleParagraph.PageBreakBefore = $true
    $titleParagraph.Range.Font.Name = 'Segoe UI'
    $titleParagraph.Range.Font.Size = 24
    $titleParagraph.Range.Font.Bold = $true
    $titleParagraph.Range.Font.Color = 2762511
    $titleParagraph.Range.ParagraphFormat.SpaceAfter = 16
    $border = $titleParagraph.Range.Borders.Item(-3)
    $border.LineStyle = 1
    $border.LineWidth = 12
    $border.Color = 758517
    Write-Log "Titulo Contenido aplicado"
  } else {
    Write-Log "ADVERTENCIA: no se encontro [[TOC_TITLE]]"
  }

  # Indice automatico con numeros de pagina
  $toc = $null
  $range = $doc.Content
  $range.Find.ClearFormatting()
  $range.Find.Text = '[[TOC]]'
  $range.Find.Forward = $true
  $range.Find.Wrap = 0
  if ($range.Find.Execute()) {
    $range.Text = ''
    $toc = $doc.TablesOfContents.Add($range, $true, 1, 2)
    Write-Log "Indice insertado"
  } else {
    Write-Log "ADVERTENCIA: no se encontro [[TOC]]"
  }

  # Estilos del indice: compactos para que quepa en dos paginas
  foreach ($style in $doc.Styles) {
    if ($style.NameLocal -match '^(TDC|TOC)\s*[12]$') {
      $style.Font.Name = 'Segoe UI'
      $style.Font.Size = 9
      $style.ParagraphFormat.SpaceBefore = 0
      $style.ParagraphFormat.SpaceAfter = 0
      $style.ParagraphFormat.LineSpacingRule = 0
    }
  }

  # Pie de pagina con numeracion, excepto en la portada
  $section = $doc.Sections.Item(1)
  $section.PageSetup.DifferentFirstPageHeaderFooter = -1
  $footer = $section.Footers.Item(1)
  $footer.Range.Text = ''

  $range = $footer.Range
  $range.Collapse(0)
  $range.InsertAfter('BoltStock Industrial · Manual de uso 1.0.4 · Página ')

  $range = $footer.Range
  $range.Collapse(0)
  $doc.Fields.Add($range, 33) | Out-Null

  $footer.Range.ParagraphFormat.Alignment = 1
  $footer.Range.Font.Name = 'Segoe UI'
  $footer.Range.Font.Size = 8
  $footer.Range.Font.Color = 9139300
  Write-Log "Pie de pagina configurado"

  # Actualizar indice y campos hasta que la paginacion quede estable
  $previousPages = -1
  for ($i = 0; $i -lt 5; $i++) {
    $doc.Repaginate()
    if ($toc) { $toc.Update() }
    $footer.Range.Fields.Update()
    $doc.Repaginate()
    $pages = $doc.ComputeStatistics(2)
    Write-Log "Paginacion intento $($i + 1): $pages paginas"
    if ($pages -eq $previousPages) { break }
    $previousPages = $pages
  }

  if ($toc) {
    $toc.Range.ParagraphFormat.SpaceBefore = 0
    $toc.Range.ParagraphFormat.SpaceAfter = 0
    $toc.Range.ParagraphFormat.LineSpacingRule = 0
    $toc.Range.Font.Name = 'Segoe UI'
    $toc.Range.Font.Size = 9
  }

  # Ultima pasada: recalcular indice con la paginacion definitiva
  $doc.Repaginate()
  if ($toc) { $toc.Update() }
  $doc.Repaginate()
  $finalPages = $doc.ComputeStatistics(2)

  # Total de paginas como texto fijo en el pie (evita caches viejos de NUMPAGES)
  $range = $footer.Range
  $range.Collapse(0)
  $range.InsertAfter(" de $finalPages")
  Write-Log "Indice actualizado ($finalPages paginas)"

  Write-Log "Guardando DOCX: $DocxPath"
  $doc.SaveAs([string]$DocxPath, [int]16)

  $pages = $doc.ComputeStatistics(2)
  Write-Log "Paginas: $pages"

  Write-Log "Exportando PDF: $PdfPath"
  $doc.ExportAsFixedFormat([string]$PdfPath, [int]17)

  Write-Log "OK"
} catch {
  Write-Log ("ERROR: " + $_.Exception.Message)
  throw
} finally {
  if ($doc -ne $null) {
    try { $doc.Close(0) } catch { }
  }
  if ($word -ne $null) {
    try { $word.Quit() } catch { }
  }
  if ($doc -ne $null) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($doc) | Out-Null }
  if ($word -ne $null) { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null }
  [GC]::Collect()
  [GC]::WaitForPendingFinalizers()
  Write-Log "Word cerrado"
}
