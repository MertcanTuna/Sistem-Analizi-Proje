# PowerShell Script to generate initial products
$categories = @(
    @{
        kategori = "Kadın"
        modeller = @(
            @{ modelKod = "W-COAT"; ad = "Siyah Deri Şişme Mont"; altKat = "Mont | Ceket"; renkler = @("Siyah", "Haki", "Krem"); raf = "A-01-01" },
            @{ modelKod = "W-TRNC"; ad = "Kuşaklı Klasik Trençkot"; altKat = "Trençkot | Yağmurluk"; renkler = @("Bej", "Taba"); raf = "A-01-02" },
            @{ modelKod = "W-KNIT"; ad = "Oversize Triko Kazak"; altKat = "Kazak | Hırka"; renkler = @("Ekru", "Vizon", "Pudra"); raf = "A-01-03" },
            @{ modelKod = "W-SWT";  ad = "Kapüşonlu Rahat Sweatshirt"; altKat = "Sweatshirt"; renkler = @("Gri", "Lila", "Siyah"); raf = "A-02-01" },
            @{ modelKod = "W-TSH";  ad = "V Yaka Modal Tişört"; altKat = "Tişört"; renkler = @("Beyaz", "Siyah", "Çizgili"); raf = "A-02-02" },
            @{ modelKod = "W-SHRT"; ad = "Poplin Salaş Gömlek"; altKat = "Gömlek"; renkler = @("Mavi", "Beyaz"); raf = "A-02-03" },
            @{ modelKod = "W-JEAN"; ad = "Yüksek Bel Geniş Paça Jean"; altKat = "Jean"; renkler = @("Açık Mavi", "Koyu Denim", "Siyah"); raf = "A-03-01" },
            @{ modelKod = "W-PNT";  ad = "Palazzo Kumaş Pantolon"; altKat = "Pantolon"; renkler = @("Siyah", "Taş", "Lacivert"); raf = "A-03-02" },
            @{ modelKod = "W-SWEAT";ad = "Jogger Rahat Eşofman Altı"; altKat = "Eşofman Altı"; renkler = @("Gri Melanj", "Antrasit"); raf = "A-03-03" },
            @{ modelKod = "W-SPRT"; ad = "Seamless Dikişsiz Spor Tayt"; altKat = "Spor Giyim"; renkler = @("Bordo", "Siyah"); raf = "A-04-01" },
            @{ modelKod = "W-SUIT"; ad = "Kruvaze Ceket & Pantolon Takım"; altKat = "Takım Elbise"; renkler = @("Ekru", "Lacivert"); raf = "A-04-02" },
            @{ modelKod = "W-SETS"; ad = "Triko İkili Uyumlu Takım"; altKat = "Uyumlu Setler"; renkler = @("Vizon", "Haki"); raf = "A-04-03" },
            @{ modelKod = "W-SHRTB";ad = "Yüksek Bel Keten Bermuda Şort"; altKat = "Şort | Bermuda"; renkler = @("Bej", "Haki"); raf = "A-04-04" }
        )
        bedenler = @("XS", "S", "M", "L", "XL")
    },
    @{
        kategori = "Erkek"
        modeller = @(
            @{ modelKod = "M-COAT"; ad = "Kapüşonlu Şişme Mont | Ceket"; altKat = "Mont | Ceket"; renkler = @("Siyah", "Haki", "Lacivert"); raf = "B-01-01" },
            @{ modelKod = "M-TRNC"; ad = "Kruvaze Trençkot | Yağmurluk"; altKat = "Trençkot | Yağmurluk"; renkler = @("Bej", "Siyah"); raf = "B-01-02" },
            @{ modelKod = "M-KNIT"; ad = "Bisiklet Yaka Kazak | Hırka"; altKat = "Kazak | Hırka"; renkler = @("Lacivert", "Gri", "Bordo"); raf = "B-01-03" },
            @{ modelKod = "M-SWT";  ad = "Fermuarlı Kapüşonlu Sweatshirt"; altKat = "Sweatshirt"; renkler = @("Gri", "Siyah", "Haki"); raf = "B-02-01" },
            @{ modelKod = "M-TSH";  ad = "Basic %100 Pamuklu Tişört"; altKat = "Tişört"; renkler = @("Beyaz", "Siyah", "Lacivert"); raf = "B-02-02" },
            @{ modelKod = "M-SHRT"; ad = "Klasik Oxford Gömlek"; altKat = "Gömlek"; renkler = @("Açık Mavi", "Beyaz"); raf = "B-02-03" },
            @{ modelKod = "M-JEAN"; ad = "Slim Fit Jean Pantolon"; altKat = "Jean"; renkler = @("Koyu Mavi", "Siyah Denim"); raf = "B-03-01" },
            @{ modelKod = "M-PNT";  ad = "Casual Chino Pantolon"; altKat = "Pantolon"; renkler = @("Bej", "Haki", "Lacivert"); raf = "B-03-02" },
            @{ modelKod = "M-SWEAT";ad = "Lastikli Paça Eşofman Altı"; altKat = "Eşofman Altı"; renkler = @("Siyah", "Antrasit"); raf = "B-03-03" },
            @{ modelKod = "M-SPRT"; ad = "Dry-Fit Antrenman Spor Giyim"; altKat = "Spor Giyim"; renkler = @("Antrasit", "Mavi"); raf = "B-04-01" },
            @{ modelKod = "M-SUIT"; ad = "Slim Fit Klasik Takım Elbise"; altKat = "Takım Elbise"; renkler = @("Siyah", "Koyu Lacivert"); raf = "B-04-02" },
            @{ modelKod = "M-SETS"; ad = "Triko Eşofman Uyumlu Set"; altKat = "Uyumlu Setler"; renkler = @("Ekru", "Gri"); raf = "B-04-03" },
            @{ modelKod = "M-SHRTB";ad = "Kargo Cepli Keten Şort | Bermuda"; altKat = "Şort | Bermuda"; renkler = @("Bej", "Haki"); raf = "B-04-04" }
        )
        bedenler = @("S", "M", "L", "XL", "XXL")
    },
    @{
        kategori = "Çocuk"
        modeller = @(
            @{ modelKod = "K-COAT"; ad = "Dinozor Baskılı Şişme Çocuk Mont"; altKat = "Mont | Ceket"; renkler = @("Lacivert", "Sarı"); raf = "C-01-01" },
            @{ modelKod = "K-SWT";  ad = "Kapüşonlu Kanguru Cepli Sweat"; altKat = "Sweatshirt"; renkler = @("Kırmızı", "Gri"); raf = "C-01-02" },
            @{ modelKod = "K-TSH";  ad = "Baskılı Organik Çocuk Tişört"; altKat = "Tişört"; renkler = @("Beyaz", "Mavi"); raf = "C-01-03" },
            @{ modelKod = "K-TRK";  ad = "2li Pamuklu Eşofman Takımı"; altKat = "Eşofman"; renkler = @("Gri Melanj", "Lacivert"); raf = "C-02-01" },
            @{ modelKod = "K-PJM";  ad = "Baskılı Pamuklu Pijama Takımı"; altKat = "Pijama"; renkler = @("Mavi", "Yeşil"); raf = "C-02-02" }
        )
        bedenler = @("3-4Y", "5-6Y", "7-8Y", "9-10Y", "11-12Y")
    },
    @{
        kategori = "Bebek"
        modeller = @(
            @{ modelKod = "B-RMP";  ad = "Peluş Kulaklı Bebek Tulum"; altKat = "Tulum"; renkler = @("Beyaz", "Açık Mavi", "Toz Pembe"); raf = "D-01-01" },
            @{ modelKod = "B-BDY";  ad = "3lü Organik Pamuklu Body Set"; altKat = "Body"; renkler = @("Renkli", "Pastel"); raf = "D-01-02" },
            @{ modelKod = "B-PNT";  ad = "Patikli Yumuşak Bebek Pantolon"; altKat = "Pantolon"; renkler = @("Gri", "Ekru"); raf = "D-02-01" },
            @{ modelKod = "B-SWT";  ad = "Düğmeli Polar Bebek Hırka"; altKat = "Hırka"; renkler = @("Sarı", "Mavi"); raf = "D-02-02" }
        )
        bedenler = @("0-3M", "3-6M", "6-9M", "9-12M", "12-18M")
    }
)

$renkKodMap = @{
    "Siyah" = "BLK"; "Beyaz" = "WHT"; "Mavi" = "BLU"; "Açık Mavi" = "LBLU"; "Lacivert" = "NAV"; "Koyu Lacivert" = "DNAV";
    "Gri" = "GRY"; "Gri Melanj" = "MGRY"; "Antrasit" = "ANT"; "Bej" = "BEI"; "Haki" = "KHA"; "Ekru" = "ECR";
    "Vizon" = "VIZ"; "Krem" = "CRM"; "Bordo" = "BOR"; "Kırmızı" = "RED"; "Pudra" = "PUD"; "Toz Pembe" = "PNK";
    "Sarı" = "YEL"; "Yeşil" = "GRN"; "Taş" = "STN"; "Lila" = "LIL"; "Koyu Denim" = "DNM"; "Siyah Denim" = "BDNM";
    "Çizgili" = "STR"; "Renkli" = "MLT"; "Pastel" = "PST"
}

$id = 1
$items = @()
foreach ($cat in $categories) {
    foreach ($m in $cat.modeller) {
        foreach ($r in $m.renkler) {
            $rKod = if ($renkKodMap.ContainsKey($r)) { $renkKodMap[$r] } else { $r.Substring(0, 3).ToUpper() }
            foreach ($b in $cat.bedenler) {
                # Format: MDL-RNK-BDN
                $sku = "$($m.modelKod)-$rKod-$b"
                $urunTamAdi = "$($m.ad) - $r ($b)"
                $stok = if ($id % 7 -eq 0) { 3 } elseif ($id % 5 -eq 0) { 5 } else { ($id % 8 + 3) * 4 }
                $kritik = 6
                
                $items += [PSCustomObject]@{
                    id = $id++
                    urun_kodu = $sku
                    urun_adi = $urunTamAdi
                    kategori = $cat.kategori
                    alt_kategori = $m.altKat
                    renk = $r
                    beden = $b
                    raf_konumu = $m.raf
                    mevcut_stok = $stok
                    kritik_stok = $kritik
                }
            }
        }
    }
}

Write-Host "Toplam Urun Sayisi: $($items.Count)"

# JSON çıktısı üret
$json = $items | ConvertTo-Json -Depth 5 -Compress
[System.IO.File]::WriteAllText("$PSScriptRoot\products_generated.json", $json, [System.Text.Encoding]::UTF8)

# SQL çıktısı üret
$sqlSb = New-Object System.Text.StringBuilder
[void]$sqlSb.AppendLine("TRUNCATE TABLE public.urunler CASCADE;")
[void]$sqlSb.AppendLine("INSERT INTO public.urunler (urun_kodu, urun_adi, kategori, alt_kategori, renk, beden, raf_konumu, mevcut_stok, kritik_stok) VALUES")

for ($i = 0; $i -lt $items.Count; $i++) {
    $it = $items[$i]
    $line = "('$($it.urun_kodu)', '$($it.urun_adi.Replace("'", "''"))', '$($it.kategori)', '$($it.alt_kategori)', '$($it.renk)', '$($it.beden)', '$($it.raf_konumu)', $($it.mevcut_stok), $($it.kritik_stok))"
    if ($i -lt ($items.Count - 1)) {
        $line += ","
    } else {
        $line += ";"
    }
    [void]$sqlSb.AppendLine($line)
}

[System.IO.File]::WriteAllText("$PSScriptRoot\seed_products.sql", $sqlSb.ToString(), [System.Text.Encoding]::UTF8)
Write-Host "seed_products.sql olusturuldu!"
