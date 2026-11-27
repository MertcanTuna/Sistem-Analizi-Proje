const INITIAL_PRODUCTS = [{"id":1,"urun_kodu":"W-COAT-BLK-XS","urun_adi":"Siyah Deri Şişme Mont - Siyah (XS)","kategori":"Kadın","alt_kategori":"Mont | Ceket","renk":"Siyah","beden":"XS","raf_konumu":"A-01-01","mevcut_stok":16,"kritik_stok":6},{"id":2,"urun_kodu":"W-COAT-BLK-S","urun_adi":"Siyah Deri Şişme Mont - Siyah (S)","kategori":"Kadın","alt_kategori":"Mont | Ceket","renk":"Siyah","beden":"S","raf_konumu":"A-01-01","mevcut_stok":20,"kritik_stok":6},{"id":3,"urun_kodu":"W-COAT-BLK-M","urun_adi":"Siyah Deri Şişme Mont - Siyah (M)","kategori":"Kadın","alt_kategori":"Mont | Ceket","renk":"Siyah","beden":"M","raf_konumu":"A-01-01","mevcut_stok":24,"kritik_stok":6},{"id":4,"urun_kodu":"W-COAT-BLK-L","urun_adi":"Siyah Deri Şişme Mont - Siyah (L)","kategori":"Kadın","alt_kategori":"Mont | Ceket","renk":"Siyah","beden":"L","raf_konumu":"A-01-01","mevcut_stok":28,"kritik_stok":6},{"id":5,"urun_kodu":"W-COAT-BLK-XL","urun_adi":"Siyah Deri Şişme Mont - Siyah (XL)","kategori":"Kadın","alt_kategori":"Mont | Ceket","renk":"Siyah","beden":"XL","raf_konumu":"A-01-01","mevcut_stok":5,"kritik_stok":6},{"id":6,"urun_kodu":"W-COAT-KHA-XS","urun_adi":"Siyah Deri Şişme Mont - Haki (XS)","kategori":"Kadın","alt_kategori":"Mont | Ceket","renk":"Haki","beden":"XS","raf_konumu":"A-01-01","mevcut_stok":36,"kritik_stok":6},{"id":7,"urun_kodu":"W-COAT-KHA-S","urun_adi":"Siyah Deri Şişme Mont - Haki (S)","kategori":"Kadın","alt_kategori":"Mont | Ceket","renk":"Haki","beden":"S","raf_konumu":"A-01-01","mevcut_stok":3,"kritik_stok":6},{"id":8,"urun_kodu":"W-COAT-KHA-M","urun_adi":"Siyah Deri Şişme Mont - Haki (M)","kategori":"Kadın","alt_kategori":"Mont | Ceket","renk":"Haki","beden":"M","raf_konumu":"A-01-01","mevcut_stok":12,"kritik_stok":6},{"id":9,"urun_kodu":"W-COAT-KHA-L","urun_adi":"Siyah Deri Şişme Mont - Haki (L)","kategori":"Kadın","alt_kategori":"Mont | Ceket","renk":"Haki","beden":"L","raf_konumu":"A-01-01","mevcut_stok":16,"kritik_stok":6},{"id":10,"urun_kodu":"W-COAT-KHA-XL","urun_adi":"Siyah Deri Şişme Mont - Haki (XL)","kategori":"Kadın","alt_kategori":"Mont | Ceket","renk":"Haki","beden":"XL","raf_konumu":"A-01-01","mevcut_stok":5,"kritik_stok":6},{"id":11,"urun_kodu":"W-COAT-CRM-XS","urun_adi":"Siyah Deri Şişme Mont - Krem (XS)","kategori":"Kadın","alt_kategori":"Mont | Ceket","renk":"Krem","beden":"XS","raf_konumu":"A-01-01","mevcut_stok":24,"kritik_stok":6},{"id":12,"urun_kodu":"W-COAT-CRM-S","urun_adi":"Siyah Deri Şişme Mont - Krem (S)","kategori":"Kadın","alt_kategori":"Mont | Ceket","renk":"Krem","beden":"S","raf_konumu":"A-01-01","mevcut_stok":28,"kritik_stok":6},{"id":13,"urun_kodu":"W-COAT-CRM-M","urun_adi":"Siyah Deri Şişme Mont - Krem (M)","kategori":"Kadın","alt_kategori":"Mont | Ceket","renk":"Krem","beden":"M","raf_konumu":"A-01-01","mevcut_stok":32,"kritik_stok":6},{"id":14,"urun_kodu":"W-COAT-CRM-L","urun_adi":"Siyah Deri Şişme Mont - Krem (L)","kategori":"Kadın","alt_kategori":"Mont | Ceket","renk":"Krem","beden":"L","raf_konumu":"A-01-01","mevcut_stok":3,"kritik_stok":6},{"id":15,"urun_kodu":"W-COAT-CRM-XL","urun_adi":"Siyah Deri Şişme Mont - Krem (XL)","kategori":"Kadın","alt_kategori":"Mont | Ceket","renk":"Krem","beden":"XL","raf_konumu":"A-01-01","mevcut_stok":5,"kritik_stok":6},{"id":16,"urun_kodu":"W-TRNC-BEI-XS","urun_adi":"Kuşaklı Klasik Trençkot - Bej (XS)","kategori":"Kadın","alt_kategori":"Trençkot | Yağmurluk","renk":"Bej","beden":"XS","raf_konumu":"A-01-02","mevcut_stok":12,"kritik_stok":6},{"id":17,"urun_kodu":"W-TRNC-BEI-S","urun_adi":"Kuşaklı Klasik Trençkot - Bej (S)","kategori":"Kadın","alt_kategori":"Trençkot | Yağmurluk","renk":"Bej","beden":"S","raf_konumu":"A-01-02","mevcut_stok":16,"kritik_stok":6},{"id":18,"urun_kodu":"W-TRNC-BEI-M","urun_adi":"Kuşaklı Klasik Trençkot - Bej (M)","kategori":"Kadın","alt_kategori":"Trençkot | Yağmurluk","renk":"Bej","beden":"M","raf_konumu":"A-01-02","mevcut_stok":20,"kritik_stok":6},{"id":19,"urun_kodu":"W-TRNC-BEI-L","urun_adi":"Kuşaklı Klasik Trençkot - Bej (L)","kategori":"Kadın","alt_kategori":"Trençkot | Yağmurluk","renk":"Bej","beden":"L","raf_konumu":"A-01-02","mevcut_stok":24,"kritik_stok":6},{"id":20,"urun_kodu":"W-TRNC-BEI-XL","urun_adi":"Kuşaklı Klasik Trençkot - Bej (XL)","kategori":"Kadın","alt_kategori":"Trençkot | Yağmurluk","renk":"Bej","beden":"XL","raf_konumu":"A-01-02","mevcut_stok":5,"kritik_stok":6},{"id":21,"urun_kodu":"W-TRNC-TAB-XS","urun_adi":"Kuşaklı Klasik Trençkot - Taba (XS)","kategori":"Kadın","alt_kategori":"Trençkot | Yağmurluk","renk":"Taba","beden":"XS","raf_konumu":"A-01-02","mevcut_stok":3,"kritik_stok":6},{"id":22,"urun_kodu":"W-TRNC-TAB-S","urun_adi":"Kuşaklı Klasik Trençkot - Taba (S)","kategori":"Kadın","alt_kategori":"Trençkot | Yağmurluk","renk":"Taba","beden":"S","raf_konumu":"A-01-02","mevcut_stok":36,"kritik_stok":6},{"id":23,"urun_kodu":"W-TRNC-TAB-M","urun_adi":"Kuşaklı Klasik Trençkot - Taba (M)","kategori":"Kadın","alt_kategori":"Trençkot | Yağmurluk","renk":"Taba","beden":"M","raf_konumu":"A-01-02","mevcut_stok":40,"kritik_stok":6},{"id":24,"urun_kodu":"W-TRNC-TAB-L","urun_adi":"Kuşaklı Klasik Trençkot - Taba (L)","kategori":"Kadın","alt_kategori":"Trençkot | Yağmurluk","renk":"Taba","beden":"L","raf_konumu":"A-01-02","mevcut_stok":12,"kritik_stok":6},{"id":25,"urun_kodu":"W-TRNC-TAB-XL","urun_adi":"Kuşaklı Klasik Trençkot - Taba (XL)","kategori":"Kadın","alt_kategori":"Trençkot | Yağmurluk","renk":"Taba","beden":"XL","raf_konumu":"A-01-02","mevcut_stok":5,"kritik_stok":6},{"id":26,"urun_kodu":"W-KNIT-ECR-XS","urun_adi":"Oversize Triko Kazak - Ekru (XS)","kategori":"Kadın","alt_kategori":"Kazak | Hırka","renk":"Ekru","beden":"XS","raf_konumu":"A-01-03","mevcut_stok":20,"kritik_stok":6},{"id":27,"urun_kodu":"W-KNIT-ECR-S","urun_adi":"Oversize Triko Kazak - Ekru (S)","kategori":"Kadın","alt_kategori":"Kazak | Hırka","renk":"Ekru","beden":"S","raf_konumu":"A-01-03","mevcut_stok":24,"kritik_stok":6},{"id":28,"urun_kodu":"W-KNIT-ECR-M","urun_adi":"Oversize Triko Kazak - Ekru (M)","kategori":"Kadın","alt_kategori":"Kazak | Hırka","renk":"Ekru","beden":"M","raf_konumu":"A-01-03","mevcut_stok":3,"kritik_stok":6},{"id":29,"urun_kodu":"W-KNIT-ECR-L","urun_adi":"Oversize Triko Kazak - Ekru (L)","kategori":"Kadın","alt_kategori":"Kazak | Hırka","renk":"Ekru","beden":"L","raf_konumu":"A-01-03","mevcut_stok":32,"kritik_stok":6},{"id":30,"urun_kodu":"W-KNIT-ECR-XL","urun_adi":"Oversize Triko Kazak - Ekru (XL)","kategori":"Kadın","alt_kategori":"Kazak | Hırka","renk":"Ekru","beden":"XL","raf_konumu":"A-01-03","mevcut_stok":5,"kritik_stok":6},{"id":31,"urun_kodu":"W-KNIT-VIZ-XS","urun_adi":"Oversize Triko Kazak - Vizon (XS)","kategori":"Kadın","alt_kategori":"Kazak | Hırka","renk":"Vizon","beden":"XS","raf_konumu":"A-01-03","mevcut_stok":40,"kritik_stok":6},{"id":32,"urun_kodu":"W-KNIT-VIZ-S","urun_adi":"Oversize Triko Kazak - Vizon (S)","kategori":"Kadın","alt_kategori":"Kazak | Hırka","renk":"Vizon","beden":"S","raf_konumu":"A-01-03","mevcut_stok":12,"kritik_stok":6},{"id":33,"urun_kodu":"W-KNIT-VIZ-M","urun_adi":"Oversize Triko Kazak - Vizon (M)","kategori":"Kadın","alt_kategori":"Kazak | Hırka","renk":"Vizon","beden":"M","raf_konumu":"A-01-03","mevcut_stok":16,"kritik_stok":6},{"id":34,"urun_kodu":"W-KNIT-VIZ-L","urun_adi":"Oversize Triko Kazak - Vizon (L)","kategori":"Kadın","alt_kategori":"Kazak | Hırka","renk":"Vizon","beden":"L","raf_konumu":"A-01-03","mevcut_stok":20,"kritik_stok":6},{"id":35,"urun_kodu":"W-KNIT-VIZ-XL","urun_adi":"Oversize Triko Kazak - Vizon (XL)","kategori":"Kadın","alt_kategori":"Kazak | Hırka","renk":"Vizon","beden":"XL","raf_konumu":"A-01-03","mevcut_stok":3,"kritik_stok":6},{"id":36,"urun_kodu":"W-KNIT-PUD-XS","urun_adi":"Oversize Triko Kazak - Pudra (XS)","kategori":"Kadın","alt_kategori":"Kazak | Hırka","renk":"Pudra","beden":"XS","raf_konumu":"A-01-03","mevcut_stok":28,"kritik_stok":6},{"id":37,"urun_kodu":"W-KNIT-PUD-S","urun_adi":"Oversize Triko Kazak - Pudra (S)","kategori":"Kadın","alt_kategori":"Kazak | Hırka","renk":"Pudra","beden":"S","raf_konumu":"A-01-03","mevcut_stok":32,"kritik_stok":6},{"id":38,"urun_kodu":"W-KNIT-PUD-M","urun_adi":"Oversize Triko Kazak - Pudra (M)","kategori":"Kadın","alt_kategori":"Kazak | Hırka","renk":"Pudra","beden":"M","raf_konumu":"A-01-03","mevcut_stok":36,"kritik_stok":6},{"id":39,"urun_kodu":"W-KNIT-PUD-L","urun_adi":"Oversize Triko Kazak - Pudra (L)","kategori":"Kadın","alt_kategori":"Kazak | Hırka","renk":"Pudra","beden":"L","raf_konumu":"A-01-03","mevcut_stok":40,"kritik_stok":6},{"id":40,"urun_kodu":"W-KNIT-PUD-XL","urun_adi":"Oversize Triko Kazak - Pudra (XL)","kategori":"Kadın","alt_kategori":"Kazak | Hırka","renk":"Pudra","beden":"XL","raf_konumu":"A-01-03","mevcut_stok":5,"kritik_stok":6},{"id":41,"urun_kodu":"W-SWT-GRY-XS","urun_adi":"Kapüşonlu Rahat Sweatshirt - Gri (XS)","kategori":"Kadın","alt_kategori":"Sweatshirt","renk":"Gri","beden":"XS","raf_konumu":"A-02-01","mevcut_stok":16,"kritik_stok":6},{"id":42,"urun_kodu":"W-SWT-GRY-S","urun_adi":"Kapüşonlu Rahat Sweatshirt - Gri (S)","kategori":"Kadın","alt_kategori":"Sweatshirt","renk":"Gri","beden":"S","raf_konumu":"A-02-01","mevcut_stok":3,"kritik_stok":6},{"id":43,"urun_kodu":"W-SWT-GRY-M","urun_adi":"Kapüşonlu Rahat Sweatshirt - Gri (M)","kategori":"Kadın","alt_kategori":"Sweatshirt","renk":"Gri","beden":"M","raf_konumu":"A-02-01","mevcut_stok":24,"kritik_stok":6},{"id":44,"urun_kodu":"W-SWT-GRY-L","urun_adi":"Kapüşonlu Rahat Sweatshirt - Gri (L)","kategori":"Kadın","alt_kategori":"Sweatshirt","renk":"Gri","beden":"L","raf_konumu":"A-02-01","mevcut_stok":28,"kritik_stok":6},{"id":45,"urun_kodu":"W-SWT-GRY-XL","urun_adi":"Kapüşonlu Rahat Sweatshirt - Gri (XL)","kategori":"Kadın","alt_kategori":"Sweatshirt","renk":"Gri","beden":"XL","raf_konumu":"A-02-01","mevcut_stok":5,"kritik_stok":6},{"id":46,"urun_kodu":"W-SWT-LIL-XS","urun_adi":"Kapüşonlu Rahat Sweatshirt - Lila (XS)","kategori":"Kadın","alt_kategori":"Sweatshirt","renk":"Lila","beden":"XS","raf_konumu":"A-02-01","mevcut_stok":36,"kritik_stok":6},{"id":47,"urun_kodu":"W-SWT-LIL-S","urun_adi":"Kapüşonlu Rahat Sweatshirt - Lila (S)","kategori":"Kadın","alt_kategori":"Sweatshirt","renk":"Lila","beden":"S","raf_konumu":"A-02-01","mevcut_stok":40,"kritik_stok":6},{"id":48,"urun_kodu":"W-SWT-LIL-M","urun_adi":"Kapüşonlu Rahat Sweatshirt - Lila (M)","kategori":"Kadın","alt_kategori":"Sweatshirt","renk":"Lila","beden":"M","raf_konumu":"A-02-01","mevcut_stok":12,"kritik_stok":6},{"id":49,"urun_kodu":"W-SWT-LIL-L","urun_adi":"Kapüşonlu Rahat Sweatshirt - Lila (L)","kategori":"Kadın","alt_kategori":"Sweatshirt","renk":"Lila","beden":"L","raf_konumu":"A-02-01","mevcut_stok":3,"kritik_stok":6},{"id":50,"urun_kodu":"W-SWT-LIL-XL","urun_adi":"Kapüşonlu Rahat Sweatshirt - Lila (XL)","kategori":"Kadın","alt_kategori":"Sweatshirt","renk":"Lila","beden":"XL","raf_konumu":"A-02-01","mevcut_stok":5,"kritik_stok":6},{"id":51,"urun_kodu":"W-SWT-BLK-XS","urun_adi":"Kapüşonlu Rahat Sweatshirt - Siyah (XS)","kategori":"Kadın","alt_kategori":"Sweatshirt","renk":"Siyah","beden":"XS","raf_konumu":"A-02-01","mevcut_stok":24,"kritik_stok":6},{"id":52,"urun_kodu":"W-SWT-BLK-S","urun_adi":"Kapüşonlu Rahat Sweatshirt - Siyah (S)","kategori":"Kadın","alt_kategori":"Sweatshirt","renk":"Siyah","beden":"S","raf_konumu":"A-02-01","mevcut_stok":28,"kritik_stok":6},{"id":53,"urun_kodu":"W-SWT-BLK-M","urun_adi":"Kapüşonlu Rahat Sweatshirt - Siyah (M)","kategori":"Kadın","alt_kategori":"Sweatshirt","renk":"Siyah","beden":"M","raf_konumu":"A-02-01","mevcut_stok":32,"kritik_stok":6},{"id":54,"urun_kodu":"W-SWT-BLK-L","urun_adi":"Kapüşonlu Rahat Sweatshirt - Siyah (L)","kategori":"Kadın","alt_kategori":"Sweatshirt","renk":"Siyah","beden":"L","raf_konumu":"A-02-01","mevcut_stok":36,"kritik_stok":6},{"id":55,"urun_kodu":"W-SWT-BLK-XL","urun_adi":"Kapüşonlu Rahat Sweatshirt - Siyah (XL)","kategori":"Kadın","alt_kategori":"Sweatshirt","renk":"Siyah","beden":"XL","raf_konumu":"A-02-01","mevcut_stok":5,"kritik_stok":6},{"id":56,"urun_kodu":"W-TSH-WHT-XS","urun_adi":"V Yaka Modal Tişört - Beyaz (XS)","kategori":"Kadın","alt_kategori":"Tişört","renk":"Beyaz","beden":"XS","raf_konumu":"A-02-02","mevcut_stok":3,"kritik_stok":6},{"id":57,"urun_kodu":"W-TSH-WHT-S","urun_adi":"V Yaka Modal Tişört - Beyaz (S)","kategori":"Kadın","alt_kategori":"Tişört","renk":"Beyaz","beden":"S","raf_konumu":"A-02-02","mevcut_stok":16,"kritik_stok":6},{"id":58,"urun_kodu":"W-TSH-WHT-M","urun_adi":"V Yaka Modal Tişört - Beyaz (M)","kategori":"Kadın","alt_kategori":"Tişört","renk":"Beyaz","beden":"M","raf_konumu":"A-02-02","mevcut_stok":20,"kritik_stok":6},{"id":59,"urun_kodu":"W-TSH-WHT-L","urun_adi":"V Yaka Modal Tişört - Beyaz (L)","kategori":"Kadın","alt_kategori":"Tişört","renk":"Beyaz","beden":"L","raf_konumu":"A-02-02","mevcut_stok":24,"kritik_stok":6},{"id":60,"urun_kodu":"W-TSH-WHT-XL","urun_adi":"V Yaka Modal Tişört - Beyaz (XL)","kategori":"Kadın","alt_kategori":"Tişört","renk":"Beyaz","beden":"XL","raf_konumu":"A-02-02","mevcut_stok":5,"kritik_stok":6},{"id":61,"urun_kodu":"W-TSH-BLK-XS","urun_adi":"V Yaka Modal Tişört - Siyah (XS)","kategori":"Kadın","alt_kategori":"Tişört","renk":"Siyah","beden":"XS","raf_konumu":"A-02-02","mevcut_stok":32,"kritik_stok":6},{"id":62,"urun_kodu":"W-TSH-BLK-S","urun_adi":"V Yaka Modal Tişört - Siyah (S)","kategori":"Kadın","alt_kategori":"Tişört","renk":"Siyah","beden":"S","raf_konumu":"A-02-02","mevcut_stok":36,"kritik_stok":6},{"id":63,"urun_kodu":"W-TSH-BLK-M","urun_adi":"V Yaka Modal Tişört - Siyah (M)","kategori":"Kadın","alt_kategori":"Tişört","renk":"Siyah","beden":"M","raf_konumu":"A-02-02","mevcut_stok":3,"kritik_stok":6},{"id":64,"urun_kodu":"W-TSH-BLK-L","urun_adi":"V Yaka Modal Tişört - Siyah (L)","kategori":"Kadın","alt_kategori":"Tişört","renk":"Siyah","beden":"L","raf_konumu":"A-02-02","mevcut_stok":12,"kritik_stok":6},{"id":65,"urun_kodu":"W-TSH-BLK-XL","urun_adi":"V Yaka Modal Tişört - Siyah (XL)","kategori":"Kadın","alt_kategori":"Tişört","renk":"Siyah","beden":"XL","raf_konumu":"A-02-02","mevcut_stok":5,"kritik_stok":6},{"id":66,"urun_kodu":"W-TSH-STR-XS","urun_adi":"V Yaka Modal Tişört - Çizgili (XS)","kategori":"Kadın","alt_kategori":"Tişört","renk":"Çizgili","beden":"XS","raf_konumu":"A-02-02","mevcut_stok":20,"kritik_stok":6},{"id":67,"urun_kodu":"W-TSH-STR-S","urun_adi":"V Yaka Modal Tişört - Çizgili (S)","kategori":"Kadın","alt_kategori":"Tişört","renk":"Çizgili","beden":"S","raf_konumu":"A-02-02","mevcut_stok":24,"kritik_stok":6},{"id":68,"urun_kodu":"W-TSH-STR-M","urun_adi":"V Yaka Modal Tişört - Çizgili (M)","kategori":"Kadın","alt_kategori":"Tişört","renk":"Çizgili","beden":"M","raf_konumu":"A-02-02","mevcut_stok":28,"kritik_stok":6},{"id":69,"urun_kodu":"W-TSH-STR-L","urun_adi":"V Yaka Modal Tişört - Çizgili (L)","kategori":"Kadın","alt_kategori":"Tişört","renk":"Çizgili","beden":"L","raf_konumu":"A-02-02","mevcut_stok":32,"kritik_stok":6},{"id":70,"urun_kodu":"W-TSH-STR-XL","urun_adi":"V Yaka Modal Tişört - Çizgili (XL)","kategori":"Kadın","alt_kategori":"Tişört","renk":"Çizgili","beden":"XL","raf_konumu":"A-02-02","mevcut_stok":3,"kritik_stok":6},{"id":71,"urun_kodu":"W-SHRT-BLU-XS","urun_adi":"Poplin Salaş Gömlek - Mavi (XS)","kategori":"Kadın","alt_kategori":"Gömlek","renk":"Mavi","beden":"XS","raf_konumu":"A-02-03","mevcut_stok":40,"kritik_stok":6},{"id":72,"urun_kodu":"W-SHRT-BLU-S","urun_adi":"Poplin Salaş Gömlek - Mavi (S)","kategori":"Kadın","alt_kategori":"Gömlek","renk":"Mavi","beden":"S","raf_konumu":"A-02-03","mevcut_stok":12,"kritik_stok":6},{"id":73,"urun_kodu":"W-SHRT-BLU-M","urun_adi":"Poplin Salaş Gömlek - Mavi (M)","kategori":"Kadın","alt_kategori":"Gömlek","renk":"Mavi","beden":"M","raf_konumu":"A-02-03","mevcut_stok":16,"kritik_stok":6},{"id":74,"urun_kodu":"W-SHRT-BLU-L","urun_adi":"Poplin Salaş Gömlek - Mavi (L)","kategori":"Kadın","alt_kategori":"Gömlek","renk":"Mavi","beden":"L","raf_konumu":"A-02-03","mevcut_stok":20,"kritik_stok":6},{"id":75,"urun_kodu":"W-SHRT-BLU-XL","urun_adi":"Poplin Salaş Gömlek - Mavi (XL)","kategori":"Kadın","alt_kategori":"Gömlek","renk":"Mavi","beden":"XL","raf_konumu":"A-02-03","mevcut_stok":5,"kritik_stok":6},{"id":76,"urun_kodu":"W-SHRT-WHT-XS","urun_adi":"Poplin Salaş Gömlek - Beyaz (XS)","kategori":"Kadın","alt_kategori":"Gömlek","renk":"Beyaz","beden":"XS","raf_konumu":"A-02-03","mevcut_stok":28,"kritik_stok":6},{"id":77,"urun_kodu":"W-SHRT-WHT-S","urun_adi":"Poplin Salaş Gömlek - Beyaz (S)","kategori":"Kadın","alt_kategori":"Gömlek","renk":"Beyaz","beden":"S","raf_konumu":"A-02-03","mevcut_stok":3,"kritik_stok":6},{"id":78,"urun_kodu":"W-SHRT-WHT-M","urun_adi":"Poplin Salaş Gömlek - Beyaz (M)","kategori":"Kadın","alt_kategori":"Gömlek","renk":"Beyaz","beden":"M","raf_konumu":"A-02-03","mevcut_stok":36,"kritik_stok":6},{"id":79,"urun_kodu":"W-SHRT-WHT-L","urun_adi":"Poplin Salaş Gömlek - Beyaz (L)","kategori":"Kadın","alt_kategori":"Gömlek","renk":"Beyaz","beden":"L","raf_konumu":"A-02-03","mevcut_stok":40,"kritik_stok":6},{"id":80,"urun_kodu":"W-SHRT-WHT-XL","urun_adi":"Poplin Salaş Gömlek - Beyaz (XL)","kategori":"Kadın","alt_kategori":"Gömlek","renk":"Beyaz","beden":"XL","raf_konumu":"A-02-03","mevcut_stok":5,"kritik_stok":6},{"id":81,"urun_kodu":"W-JEAN-LBLU-XS","urun_adi":"Yüksek Bel Geniş Paça Jean - Açık Mavi (XS)","kategori":"Kadın","alt_kategori":"Jean","renk":"Açık Mavi","beden":"XS","raf_konumu":"A-03-01","mevcut_stok":16,"kritik_stok":6},{"id":82,"urun_kodu":"W-JEAN-LBLU-S","urun_adi":"Yüksek Bel Geniş Paça Jean - Açık Mavi (S)","kategori":"Kadın","alt_kategori":"Jean","renk":"Açık Mavi","beden":"S","raf_konumu":"A-03-01","mevcut_stok":20,"kritik_stok":6},{"id":83,"urun_kodu":"W-JEAN-LBLU-M","urun_adi":"Yüksek Bel Geniş Paça Jean - Açık Mavi (M)","kategori":"Kadın","alt_kategori":"Jean","renk":"Açık Mavi","beden":"M","raf_konumu":"A-03-01","mevcut_stok":24,"kritik_stok":6},{"id":84,"urun_kodu":"W-JEAN-LBLU-L","urun_adi":"Yüksek Bel Geniş Paça Jean - Açık Mavi (L)","kategori":"Kadın","alt_kategori":"Jean","renk":"Açık Mavi","beden":"L","raf_konumu":"A-03-01","mevcut_stok":3,"kritik_stok":6},{"id":85,"urun_kodu":"W-JEAN-LBLU-XL","urun_adi":"Yüksek Bel Geniş Paça Jean - Açık Mavi (XL)","kategori":"Kadın","alt_kategori":"Jean","renk":"Açık Mavi","beden":"XL","raf_konumu":"A-03-01","mevcut_stok":5,"kritik_stok":6},{"id":86,"urun_kodu":"W-JEAN-DNM-XS","urun_adi":"Yüksek Bel Geniş Paça Jean - Koyu Denim (XS)","kategori":"Kadın","alt_kategori":"Jean","renk":"Koyu Denim","beden":"XS","raf_konumu":"A-03-01","mevcut_stok":36,"kritik_stok":6},{"id":87,"urun_kodu":"W-JEAN-DNM-S","urun_adi":"Yüksek Bel Geniş Paça Jean - Koyu Denim (S)","kategori":"Kadın","alt_kategori":"Jean","renk":"Koyu Denim","beden":"S","raf_konumu":"A-03-01","mevcut_stok":40,"kritik_stok":6},{"id":88,"urun_kodu":"W-JEAN-DNM-M","urun_adi":"Yüksek Bel Geniş Paça Jean - Koyu Denim (M)","kategori":"Kadın","alt_kategori":"Jean","renk":"Koyu Denim","beden":"M","raf_konumu":"A-03-01","mevcut_stok":12,"kritik_stok":6},{"id":89,"urun_kodu":"W-JEAN-DNM-L","urun_adi":"Yüksek Bel Geniş Paça Jean - Koyu Denim (L)","kategori":"Kadın","alt_kategori":"Jean","renk":"Koyu Denim","beden":"L","raf_konumu":"A-03-01","mevcut_stok":16,"kritik_stok":6},{"id":90,"urun_kodu":"W-JEAN-DNM-XL","urun_adi":"Yüksek Bel Geniş Paça Jean - Koyu Denim (XL)","kategori":"Kadın","alt_kategori":"Jean","renk":"Koyu Denim","beden":"XL","raf_konumu":"A-03-01","mevcut_stok":5,"kritik_stok":6},{"id":91,"urun_kodu":"W-JEAN-BLK-XS","urun_adi":"Yüksek Bel Geniş Paça Jean - Siyah (XS)","kategori":"Kadın","alt_kategori":"Jean","renk":"Siyah","beden":"XS","raf_konumu":"A-03-01","mevcut_stok":3,"kritik_stok":6},{"id":92,"urun_kodu":"W-JEAN-BLK-S","urun_adi":"Yüksek Bel Geniş Paça Jean - Siyah (S)","kategori":"Kadın","alt_kategori":"Jean","renk":"Siyah","beden":"S","raf_konumu":"A-03-01","mevcut_stok":28,"kritik_stok":6},{"id":93,"urun_kodu":"W-JEAN-BLK-M","urun_adi":"Yüksek Bel Geniş Paça Jean - Siyah (M)","kategori":"Kadın","alt_kategori":"Jean","renk":"Siyah","beden":"M","raf_konumu":"A-03-01","mevcut_stok":32,"kritik_stok":6},{"id":94,"urun_kodu":"W-JEAN-BLK-L","urun_adi":"Yüksek Bel Geniş Paça Jean - Siyah (L)","kategori":"Kadın","alt_kategori":"Jean","renk":"Siyah","beden":"L","raf_konumu":"A-03-01","mevcut_stok":36,"kritik_stok":6},{"id":95,"urun_kodu":"W-JEAN-BLK-XL","urun_adi":"Yüksek Bel Geniş Paça Jean - Siyah (XL)","kategori":"Kadın","alt_kategori":"Jean","renk":"Siyah","beden":"XL","raf_konumu":"A-03-01","mevcut_stok":5,"kritik_stok":6},{"id":96,"urun_kodu":"W-PNT-BLK-XS","urun_adi":"Palazzo Kumaş Pantolon - Siyah (XS)","kategori":"Kadın","alt_kategori":"Pantolon","renk":"Siyah","beden":"XS","raf_konumu":"A-03-02","mevcut_stok":12,"kritik_stok":6},{"id":97,"urun_kodu":"W-PNT-BLK-S","urun_adi":"Palazzo Kumaş Pantolon - Siyah (S)","kategori":"Kadın","alt_kategori":"Pantolon","renk":"Siyah","beden":"S","raf_konumu":"A-03-02","mevcut_stok":16,"kritik_stok":6},{"id":98,"urun_kodu":"W-PNT-BLK-M","urun_adi":"Palazzo Kumaş Pantolon - Siyah (M)","kategori":"Kadın","alt_kategori":"Pantolon","renk":"Siyah","beden":"M","raf_konumu":"A-03-02","mevcut_stok":3,"kritik_stok":6},{"id":99,"urun_kodu":"W-PNT-BLK-L","urun_adi":"Palazzo Kumaş Pantolon - Siyah (L)","kategori":"Kadın","alt_kategori":"Pantolon","renk":"Siyah","beden":"L","raf_konumu":"A-03-02","mevcut_stok":24,"kritik_stok":6},{"id":100,"urun_kodu":"W-PNT-BLK-XL","urun_adi":"Palazzo Kumaş Pantolon - Siyah (XL)","kategori":"Kadın","alt_kategori":"Pantolon","renk":"Siyah","beden":"XL","raf_konumu":"A-03-02","mevcut_stok":5,"kritik_stok":6},{"id":101,"urun_kodu":"W-PNT-STN-XS","urun_adi":"Palazzo Kumaş Pantolon - Taş (XS)","kategori":"Kadın","alt_kategori":"Pantolon","renk":"Taş","beden":"XS","raf_konumu":"A-03-02","mevcut_stok":32,"kritik_stok":6},{"id":102,"urun_kodu":"W-PNT-STN-S","urun_adi":"Palazzo Kumaş Pantolon - Taş (S)","kategori":"Kadın","alt_kategori":"Pantolon","renk":"Taş","beden":"S","raf_konumu":"A-03-02","mevcut_stok":36,"kritik_stok":6},{"id":103,"urun_kodu":"W-PNT-STN-M","urun_adi":"Palazzo Kumaş Pantolon - Taş (M)","kategori":"Kadın","alt_kategori":"Pantolon","renk":"Taş","beden":"M","raf_konumu":"A-03-02","mevcut_stok":40,"kritik_stok":6},{"id":104,"urun_kodu":"W-PNT-STN-L","urun_adi":"Palazzo Kumaş Pantolon - Taş (L)","kategori":"Kadın","alt_kategori":"Pantolon","renk":"Taş","beden":"L","raf_konumu":"A-03-02","mevcut_stok":12,"kritik_stok":6},{"id":105,"urun_kodu":"W-PNT-STN-XL","urun_adi":"Palazzo Kumaş Pantolon - Taş (XL)","kategori":"Kadın","alt_kategori":"Pantolon","renk":"Taş","beden":"XL","raf_konumu":"A-03-02","mevcut_stok":3,"kritik_stok":6},{"id":106,"urun_kodu":"W-PNT-NAV-XS","urun_adi":"Palazzo Kumaş Pantolon - Lacivert (XS)","kategori":"Kadın","alt_kategori":"Pantolon","renk":"Lacivert","beden":"XS","raf_konumu":"A-03-02","mevcut_stok":20,"kritik_stok":6},{"id":107,"urun_kodu":"W-PNT-NAV-S","urun_adi":"Palazzo Kumaş Pantolon - Lacivert (S)","kategori":"Kadın","alt_kategori":"Pantolon","renk":"Lacivert","beden":"S","raf_konumu":"A-03-02","mevcut_stok":24,"kritik_stok":6},{"id":108,"urun_kodu":"W-PNT-NAV-M","urun_adi":"Palazzo Kumaş Pantolon - Lacivert (M)","kategori":"Kadın","alt_kategori":"Pantolon","renk":"Lacivert","beden":"M","raf_konumu":"A-03-02","mevcut_stok":28,"kritik_stok":6},{"id":109,"urun_kodu":"W-PNT-NAV-L","urun_adi":"Palazzo Kumaş Pantolon - Lacivert (L)","kategori":"Kadın","alt_kategori":"Pantolon","renk":"Lacivert","beden":"L","raf_konumu":"A-03-02","mevcut_stok":32,"kritik_stok":6},{"id":110,"urun_kodu":"W-PNT-NAV-XL","urun_adi":"Palazzo Kumaş Pantolon - Lacivert (XL)","kategori":"Kadın","alt_kategori":"Pantolon","renk":"Lacivert","beden":"XL","raf_konumu":"A-03-02","mevcut_stok":5,"kritik_stok":6},{"id":111,"urun_kodu":"W-SWEAT-MGRY-XS","urun_adi":"Jogger Rahat Eşofman Altı - Gri Melanj (XS)","kategori":"Kadın","alt_kategori":"Eşofman Altı","renk":"Gri Melanj","beden":"XS","raf_konumu":"A-03-03","mevcut_stok":40,"kritik_stok":6},{"id":112,"urun_kodu":"W-SWEAT-MGRY-S","urun_adi":"Jogger Rahat Eşofman Altı - Gri Melanj (S)","kategori":"Kadın","alt_kategori":"Eşofman Altı","renk":"Gri Melanj","beden":"S","raf_konumu":"A-03-03","mevcut_stok":3,"kritik_stok":6},{"id":113,"urun_kodu":"W-SWEAT-MGRY-M","urun_adi":"Jogger Rahat Eşofman Altı - Gri Melanj (M)","kategori":"Kadın","alt_kategori":"Eşofman Altı","renk":"Gri Melanj","beden":"M","raf_konumu":"A-03-03","mevcut_stok":16,"kritik_stok":6},{"id":114,"urun_kodu":"W-SWEAT-MGRY-L","urun_adi":"Jogger Rahat Eşofman Altı - Gri Melanj (L)","kategori":"Kadın","alt_kategori":"Eşofman Altı","renk":"Gri Melanj","beden":"L","raf_konumu":"A-03-03","mevcut_stok":20,"kritik_stok":6},{"id":115,"urun_kodu":"W-SWEAT-MGRY-XL","urun_adi":"Jogger Rahat Eşofman Altı - Gri Melanj (XL)","kategori":"Kadın","alt_kategori":"Eşofman Altı","renk":"Gri Melanj","beden":"XL","raf_konumu":"A-03-03","mevcut_stok":5,"kritik_stok":6},{"id":116,"urun_kodu":"W-SWEAT-ANT-XS","urun_adi":"Jogger Rahat Eşofman Altı - Antrasit (XS)","kategori":"Kadın","alt_kategori":"Eşofman Altı","renk":"Antrasit","beden":"XS","raf_konumu":"A-03-03","mevcut_stok":28,"kritik_stok":6},{"id":117,"urun_kodu":"W-SWEAT-ANT-S","urun_adi":"Jogger Rahat Eşofman Altı - Antrasit (S)","kategori":"Kadın","alt_kategori":"Eşofman Altı","renk":"Antrasit","beden":"S","raf_konumu":"A-03-03","mevcut_stok":32,"kritik_stok":6},{"id":118,"urun_kodu":"W-SWEAT-ANT-M","urun_adi":"Jogger Rahat Eşofman Altı - Antrasit (M)","kategori":"Kadın","alt_kategori":"Eşofman Altı","renk":"Antrasit","beden":"M","raf_konumu":"A-03-03","mevcut_stok":36,"kritik_stok":6},{"id":119,"urun_kodu":"W-SWEAT-ANT-L","urun_adi":"Jogger Rahat Eşofman Altı - Antrasit (L)","kategori":"Kadın","alt_kategori":"Eşofman Altı","renk":"Antrasit","beden":"L","raf_konumu":"A-03-03","mevcut_stok":3,"kritik_stok":6},{"id":120,"urun_kodu":"W-SWEAT-ANT-XL","urun_adi":"Jogger Rahat Eşofman Altı - Antrasit (XL)","kategori":"Kadın","alt_kategori":"Eşofman Altı","renk":"Antrasit","beden":"XL","raf_konumu":"A-03-03","mevcut_stok":5,"kritik_stok":6},{"id":121,"urun_kodu":"W-SPRT-BOR-XS","urun_adi":"Seamless Dikişsiz Spor Tayt - Bordo (XS)","kategori":"Kadın","alt_kategori":"Spor Giyim","renk":"Bordo","beden":"XS","raf_konumu":"A-04-01","mevcut_stok":16,"kritik_stok":6},{"id":122,"urun_kodu":"W-SPRT-BOR-S","urun_adi":"Seamless Dikişsiz Spor Tayt - Bordo (S)","kategori":"Kadın","alt_kategori":"Spor Giyim","renk":"Bordo","beden":"S","raf_konumu":"A-04-01","mevcut_stok":20,"kritik_stok":6},{"id":123,"urun_kodu":"W-SPRT-BOR-M","urun_adi":"Seamless Dikişsiz Spor Tayt - Bordo (M)","kategori":"Kadın","alt_kategori":"Spor Giyim","renk":"Bordo","beden":"M","raf_konumu":"A-04-01","mevcut_stok":24,"kritik_stok":6},{"id":124,"urun_kodu":"W-SPRT-BOR-L","urun_adi":"Seamless Dikişsiz Spor Tayt - Bordo (L)","kategori":"Kadın","alt_kategori":"Spor Giyim","renk":"Bordo","beden":"L","raf_konumu":"A-04-01","mevcut_stok":28,"kritik_stok":6},{"id":125,"urun_kodu":"W-SPRT-BOR-XL","urun_adi":"Seamless Dikişsiz Spor Tayt - Bordo (XL)","kategori":"Kadın","alt_kategori":"Spor Giyim","renk":"Bordo","beden":"XL","raf_konumu":"A-04-01","mevcut_stok":5,"kritik_stok":6},{"id":126,"urun_kodu":"W-SPRT-BLK-XS","urun_adi":"Seamless Dikişsiz Spor Tayt - Siyah (XS)","kategori":"Kadın","alt_kategori":"Spor Giyim","renk":"Siyah","beden":"XS","raf_konumu":"A-04-01","mevcut_stok":3,"kritik_stok":6},{"id":127,"urun_kodu":"W-SPRT-BLK-S","urun_adi":"Seamless Dikişsiz Spor Tayt - Siyah (S)","kategori":"Kadın","alt_kategori":"Spor Giyim","renk":"Siyah","beden":"S","raf_konumu":"A-04-01","mevcut_stok":40,"kritik_stok":6},{"id":128,"urun_kodu":"W-SPRT-BLK-M","urun_adi":"Seamless Dikişsiz Spor Tayt - Siyah (M)","kategori":"Kadın","alt_kategori":"Spor Giyim","renk":"Siyah","beden":"M","raf_konumu":"A-04-01","mevcut_stok":12,"kritik_stok":6},{"id":129,"urun_kodu":"W-SPRT-BLK-L","urun_adi":"Seamless Dikişsiz Spor Tayt - Siyah (L)","kategori":"Kadın","alt_kategori":"Spor Giyim","renk":"Siyah","beden":"L","raf_konumu":"A-04-01","mevcut_stok":16,"kritik_stok":6},{"id":130,"urun_kodu":"W-SPRT-BLK-XL","urun_adi":"Seamless Dikişsiz Spor Tayt - Siyah (XL)","kategori":"Kadın","alt_kategori":"Spor Giyim","renk":"Siyah","beden":"XL","raf_konumu":"A-04-01","mevcut_stok":5,"kritik_stok":6},{"id":131,"urun_kodu":"W-SUIT-ECR-XS","urun_adi":"Kruvaze Ceket \u0026 Pantolon Takım - Ekru (XS)","kategori":"Kadın","alt_kategori":"Takım Elbise","renk":"Ekru","beden":"XS","raf_konumu":"A-04-02","mevcut_stok":24,"kritik_stok":6},{"id":132,"urun_kodu":"W-SUIT-ECR-S","urun_adi":"Kruvaze Ceket \u0026 Pantolon Takım - Ekru (S)","kategori":"Kadın","alt_kategori":"Takım Elbise","renk":"Ekru","beden":"S","raf_konumu":"A-04-02","mevcut_stok":28,"kritik_stok":6},{"id":133,"urun_kodu":"W-SUIT-ECR-M","urun_adi":"Kruvaze Ceket \u0026 Pantolon Takım - Ekru (M)","kategori":"Kadın","alt_kategori":"Takım Elbise","renk":"Ekru","beden":"M","raf_konumu":"A-04-02","mevcut_stok":3,"kritik_stok":6},{"id":134,"urun_kodu":"W-SUIT-ECR-L","urun_adi":"Kruvaze Ceket \u0026 Pantolon Takım - Ekru (L)","kategori":"Kadın","alt_kategori":"Takım Elbise","renk":"Ekru","beden":"L","raf_konumu":"A-04-02","mevcut_stok":36,"kritik_stok":6},{"id":135,"urun_kodu":"W-SUIT-ECR-XL","urun_adi":"Kruvaze Ceket \u0026 Pantolon Takım - Ekru (XL)","kategori":"Kadın","alt_kategori":"Takım Elbise","renk":"Ekru","beden":"XL","raf_konumu":"A-04-02","mevcut_stok":5,"kritik_stok":6},{"id":136,"urun_kodu":"W-SUIT-NAV-XS","urun_adi":"Kruvaze Ceket \u0026 Pantolon Takım - Lacivert (XS)","kategori":"Kadın","alt_kategori":"Takım Elbise","renk":"Lacivert","beden":"XS","raf_konumu":"A-04-02","mevcut_stok":12,"kritik_stok":6},{"id":137,"urun_kodu":"W-SUIT-NAV-S","urun_adi":"Kruvaze Ceket \u0026 Pantolon Takım - Lacivert (S)","kategori":"Kadın","alt_kategori":"Takım Elbise","renk":"Lacivert","beden":"S","raf_konumu":"A-04-02","mevcut_stok":16,"kritik_stok":6},{"id":138,"urun_kodu":"W-SUIT-NAV-M","urun_adi":"Kruvaze Ceket \u0026 Pantolon Takım - Lacivert (M)","kategori":"Kadın","alt_kategori":"Takım Elbise","renk":"Lacivert","beden":"M","raf_konumu":"A-04-02","mevcut_stok":20,"kritik_stok":6},{"id":139,"urun_kodu":"W-SUIT-NAV-L","urun_adi":"Kruvaze Ceket \u0026 Pantolon Takım - Lacivert (L)","kategori":"Kadın","alt_kategori":"Takım Elbise","renk":"Lacivert","beden":"L","raf_konumu":"A-04-02","mevcut_stok":24,"kritik_stok":6},{"id":140,"urun_kodu":"W-SUIT-NAV-XL","urun_adi":"Kruvaze Ceket \u0026 Pantolon Takım - Lacivert (XL)","kategori":"Kadın","alt_kategori":"Takım Elbise","renk":"Lacivert","beden":"XL","raf_konumu":"A-04-02","mevcut_stok":3,"kritik_stok":6},{"id":141,"urun_kodu":"W-SETS-VIZ-XS","urun_adi":"Triko İkili Uyumlu Takım - Vizon (XS)","kategori":"Kadın","alt_kategori":"Uyumlu Setler","renk":"Vizon","beden":"XS","raf_konumu":"A-04-03","mevcut_stok":32,"kritik_stok":6},{"id":142,"urun_kodu":"W-SETS-VIZ-S","urun_adi":"Triko İkili Uyumlu Takım - Vizon (S)","kategori":"Kadın","alt_kategori":"Uyumlu Setler","renk":"Vizon","beden":"S","raf_konumu":"A-04-03","mevcut_stok":36,"kritik_stok":6},{"id":143,"urun_kodu":"W-SETS-VIZ-M","urun_adi":"Triko İkili Uyumlu Takım - Vizon (M)","kategori":"Kadın","alt_kategori":"Uyumlu Setler","renk":"Vizon","beden":"M","raf_konumu":"A-04-03","mevcut_stok":40,"kritik_stok":6},{"id":144,"urun_kodu":"W-SETS-VIZ-L","urun_adi":"Triko İkili Uyumlu Takım - Vizon (L)","kategori":"Kadın","alt_kategori":"Uyumlu Setler","renk":"Vizon","beden":"L","raf_konumu":"A-04-03","mevcut_stok":12,"kritik_stok":6},{"id":145,"urun_kodu":"W-SETS-VIZ-XL","urun_adi":"Triko İkili Uyumlu Takım - Vizon (XL)","kategori":"Kadın","alt_kategori":"Uyumlu Setler","renk":"Vizon","beden":"XL","raf_konumu":"A-04-03","mevcut_stok":5,"kritik_stok":6},{"id":146,"urun_kodu":"W-SETS-KHA-XS","urun_adi":"Triko İkili Uyumlu Takım - Haki (XS)","kategori":"Kadın","alt_kategori":"Uyumlu Setler","renk":"Haki","beden":"XS","raf_konumu":"A-04-03","mevcut_stok":20,"kritik_stok":6},{"id":147,"urun_kodu":"W-SETS-KHA-S","urun_adi":"Triko İkili Uyumlu Takım - Haki (S)","kategori":"Kadın","alt_kategori":"Uyumlu Setler","renk":"Haki","beden":"S","raf_konumu":"A-04-03","mevcut_stok":3,"kritik_stok":6},{"id":148,"urun_kodu":"W-SETS-KHA-M","urun_adi":"Triko İkili Uyumlu Takım - Haki (M)","kategori":"Kadın","alt_kategori":"Uyumlu Setler","renk":"Haki","beden":"M","raf_konumu":"A-04-03","mevcut_stok":28,"kritik_stok":6},{"id":149,"urun_kodu":"W-SETS-KHA-L","urun_adi":"Triko İkili Uyumlu Takım - Haki (L)","kategori":"Kadın","alt_kategori":"Uyumlu Setler","renk":"Haki","beden":"L","raf_konumu":"A-04-03","mevcut_stok":32,"kritik_stok":6},{"id":150,"urun_kodu":"W-SETS-KHA-XL","urun_adi":"Triko İkili Uyumlu Takım - Haki (XL)","kategori":"Kadın","alt_kategori":"Uyumlu Setler","renk":"Haki","beden":"XL","raf_konumu":"A-04-03","mevcut_stok":5,"kritik_stok":6},{"id":151,"urun_kodu":"W-SHRTB-BEI-XS","urun_adi":"Yüksek Bel Keten Bermuda Şort - Bej (XS)","kategori":"Kadın","alt_kategori":"Şort | Bermuda","renk":"Bej","beden":"XS","raf_konumu":"A-04-04","mevcut_stok":40,"kritik_stok":6},{"id":152,"urun_kodu":"W-SHRTB-BEI-S","urun_adi":"Yüksek Bel Keten Bermuda Şort - Bej (S)","kategori":"Kadın","alt_kategori":"Şort | Bermuda","renk":"Bej","beden":"S","raf_konumu":"A-04-04","mevcut_stok":12,"kritik_stok":6},{"id":153,"urun_kodu":"W-SHRTB-BEI-M","urun_adi":"Yüksek Bel Keten Bermuda Şort - Bej (M)","kategori":"Kadın","alt_kategori":"Şort | Bermuda","renk":"Bej","beden":"M","raf_konumu":"A-04-04","mevcut_stok":16,"kritik_stok":6},{"id":154,"urun_kodu":"W-SHRTB-BEI-L","urun_adi":"Yüksek Bel Keten Bermuda Şort - Bej (L)","kategori":"Kadın","alt_kategori":"Şort | Bermuda","renk":"Bej","beden":"L","raf_konumu":"A-04-04","mevcut_stok":3,"kritik_stok":6},{"id":155,"urun_kodu":"W-SHRTB-BEI-XL","urun_adi":"Yüksek Bel Keten Bermuda Şort - Bej (XL)","kategori":"Kadın","alt_kategori":"Şort | Bermuda","renk":"Bej","beden":"XL","raf_konumu":"A-04-04","mevcut_stok":5,"kritik_stok":6},{"id":156,"urun_kodu":"W-SHRTB-KHA-XS","urun_adi":"Yüksek Bel Keten Bermuda Şort - Haki (XS)","kategori":"Kadın","alt_kategori":"Şort | Bermuda","renk":"Haki","beden":"XS","raf_konumu":"A-04-04","mevcut_stok":28,"kritik_stok":6},{"id":157,"urun_kodu":"W-SHRTB-KHA-S","urun_adi":"Yüksek Bel Keten Bermuda Şort - Haki (S)","kategori":"Kadın","alt_kategori":"Şort | Bermuda","renk":"Haki","beden":"S","raf_konumu":"A-04-04","mevcut_stok":32,"kritik_stok":6},{"id":158,"urun_kodu":"W-SHRTB-KHA-M","urun_adi":"Yüksek Bel Keten Bermuda Şort - Haki (M)","kategori":"Kadın","alt_kategori":"Şort | Bermuda","renk":"Haki","beden":"M","raf_konumu":"A-04-04","mevcut_stok":36,"kritik_stok":6},{"id":159,"urun_kodu":"W-SHRTB-KHA-L","urun_adi":"Yüksek Bel Keten Bermuda Şort - Haki (L)","kategori":"Kadın","alt_kategori":"Şort | Bermuda","renk":"Haki","beden":"L","raf_konumu":"A-04-04","mevcut_stok":40,"kritik_stok":6},{"id":160,"urun_kodu":"W-SHRTB-KHA-XL","urun_adi":"Yüksek Bel Keten Bermuda Şort - Haki (XL)","kategori":"Kadın","alt_kategori":"Şort | Bermuda","renk":"Haki","beden":"XL","raf_konumu":"A-04-04","mevcut_stok":5,"kritik_stok":6},{"id":161,"urun_kodu":"M-COAT-BLK-S","urun_adi":"Kapüşonlu Şişme Mont | Ceket - Siyah (S)","kategori":"Erkek","alt_kategori":"Mont | Ceket","renk":"Siyah","beden":"S","raf_konumu":"B-01-01","mevcut_stok":3,"kritik_stok":6},{"id":162,"urun_kodu":"M-COAT-BLK-M","urun_adi":"Kapüşonlu Şişme Mont | Ceket - Siyah (M)","kategori":"Erkek","alt_kategori":"Mont | Ceket","renk":"Siyah","beden":"M","raf_konumu":"B-01-01","mevcut_stok":20,"kritik_stok":6},{"id":163,"urun_kodu":"M-COAT-BLK-L","urun_adi":"Kapüşonlu Şişme Mont | Ceket - Siyah (L)","kategori":"Erkek","alt_kategori":"Mont | Ceket","renk":"Siyah","beden":"L","raf_konumu":"B-01-01","mevcut_stok":24,"kritik_stok":6},{"id":164,"urun_kodu":"M-COAT-BLK-XL","urun_adi":"Kapüşonlu Şişme Mont | Ceket - Siyah (XL)","kategori":"Erkek","alt_kategori":"Mont | Ceket","renk":"Siyah","beden":"XL","raf_konumu":"B-01-01","mevcut_stok":28,"kritik_stok":6},{"id":165,"urun_kodu":"M-COAT-BLK-XXL","urun_adi":"Kapüşonlu Şişme Mont | Ceket - Siyah (XXL)","kategori":"Erkek","alt_kategori":"Mont | Ceket","renk":"Siyah","beden":"XXL","raf_konumu":"B-01-01","mevcut_stok":5,"kritik_stok":6},{"id":166,"urun_kodu":"M-COAT-KHA-S","urun_adi":"Kapüşonlu Şişme Mont | Ceket - Haki (S)","kategori":"Erkek","alt_kategori":"Mont | Ceket","renk":"Haki","beden":"S","raf_konumu":"B-01-01","mevcut_stok":36,"kritik_stok":6},{"id":167,"urun_kodu":"M-COAT-KHA-M","urun_adi":"Kapüşonlu Şişme Mont | Ceket - Haki (M)","kategori":"Erkek","alt_kategori":"Mont | Ceket","renk":"Haki","beden":"M","raf_konumu":"B-01-01","mevcut_stok":40,"kritik_stok":6},{"id":168,"urun_kodu":"M-COAT-KHA-L","urun_adi":"Kapüşonlu Şişme Mont | Ceket - Haki (L)","kategori":"Erkek","alt_kategori":"Mont | Ceket","renk":"Haki","beden":"L","raf_konumu":"B-01-01","mevcut_stok":3,"kritik_stok":6},{"id":169,"urun_kodu":"M-COAT-KHA-XL","urun_adi":"Kapüşonlu Şişme Mont | Ceket - Haki (XL)","kategori":"Erkek","alt_kategori":"Mont | Ceket","renk":"Haki","beden":"XL","raf_konumu":"B-01-01","mevcut_stok":16,"kritik_stok":6},{"id":170,"urun_kodu":"M-COAT-KHA-XXL","urun_adi":"Kapüşonlu Şişme Mont | Ceket - Haki (XXL)","kategori":"Erkek","alt_kategori":"Mont | Ceket","renk":"Haki","beden":"XXL","raf_konumu":"B-01-01","mevcut_stok":5,"kritik_stok":6},{"id":171,"urun_kodu":"M-COAT-NAV-S","urun_adi":"Kapüşonlu Şişme Mont | Ceket - Lacivert (S)","kategori":"Erkek","alt_kategori":"Mont | Ceket","renk":"Lacivert","beden":"S","raf_konumu":"B-01-01","mevcut_stok":24,"kritik_stok":6},{"id":172,"urun_kodu":"M-COAT-NAV-M","urun_adi":"Kapüşonlu Şişme Mont | Ceket - Lacivert (M)","kategori":"Erkek","alt_kategori":"Mont | Ceket","renk":"Lacivert","beden":"M","raf_konumu":"B-01-01","mevcut_stok":28,"kritik_stok":6},{"id":173,"urun_kodu":"M-COAT-NAV-L","urun_adi":"Kapüşonlu Şişme Mont | Ceket - Lacivert (L)","kategori":"Erkek","alt_kategori":"Mont | Ceket","renk":"Lacivert","beden":"L","raf_konumu":"B-01-01","mevcut_stok":32,"kritik_stok":6},{"id":174,"urun_kodu":"M-COAT-NAV-XL","urun_adi":"Kapüşonlu Şişme Mont | Ceket - Lacivert (XL)","kategori":"Erkek","alt_kategori":"Mont | Ceket","renk":"Lacivert","beden":"XL","raf_konumu":"B-01-01","mevcut_stok":36,"kritik_stok":6},{"id":175,"urun_kodu":"M-COAT-NAV-XXL","urun_adi":"Kapüşonlu Şişme Mont | Ceket - Lacivert (XXL)","kategori":"Erkek","alt_kategori":"Mont | Ceket","renk":"Lacivert","beden":"XXL","raf_konumu":"B-01-01","mevcut_stok":3,"kritik_stok":6},{"id":176,"urun_kodu":"M-TRNC-BEI-S","urun_adi":"Kruvaze Trençkot | Yağmurluk - Bej (S)","kategori":"Erkek","alt_kategori":"Trençkot | Yağmurluk","renk":"Bej","beden":"S","raf_konumu":"B-01-02","mevcut_stok":12,"kritik_stok":6},{"id":177,"urun_kodu":"M-TRNC-BEI-M","urun_adi":"Kruvaze Trençkot | Yağmurluk - Bej (M)","kategori":"Erkek","alt_kategori":"Trençkot | Yağmurluk","renk":"Bej","beden":"M","raf_konumu":"B-01-02","mevcut_stok":16,"kritik_stok":6},{"id":178,"urun_kodu":"M-TRNC-BEI-L","urun_adi":"Kruvaze Trençkot | Yağmurluk - Bej (L)","kategori":"Erkek","alt_kategori":"Trençkot | Yağmurluk","renk":"Bej","beden":"L","raf_konumu":"B-01-02","mevcut_stok":20,"kritik_stok":6},{"id":179,"urun_kodu":"M-TRNC-BEI-XL","urun_adi":"Kruvaze Trençkot | Yağmurluk - Bej (XL)","kategori":"Erkek","alt_kategori":"Trençkot | Yağmurluk","renk":"Bej","beden":"XL","raf_konumu":"B-01-02","mevcut_stok":24,"kritik_stok":6},{"id":180,"urun_kodu":"M-TRNC-BEI-XXL","urun_adi":"Kruvaze Trençkot | Yağmurluk - Bej (XXL)","kategori":"Erkek","alt_kategori":"Trençkot | Yağmurluk","renk":"Bej","beden":"XXL","raf_konumu":"B-01-02","mevcut_stok":5,"kritik_stok":6},{"id":181,"urun_kodu":"M-TRNC-BLK-S","urun_adi":"Kruvaze Trençkot | Yağmurluk - Siyah (S)","kategori":"Erkek","alt_kategori":"Trençkot | Yağmurluk","renk":"Siyah","beden":"S","raf_konumu":"B-01-02","mevcut_stok":32,"kritik_stok":6},{"id":182,"urun_kodu":"M-TRNC-BLK-M","urun_adi":"Kruvaze Trençkot | Yağmurluk - Siyah (M)","kategori":"Erkek","alt_kategori":"Trençkot | Yağmurluk","renk":"Siyah","beden":"M","raf_konumu":"B-01-02","mevcut_stok":3,"kritik_stok":6},{"id":183,"urun_kodu":"M-TRNC-BLK-L","urun_adi":"Kruvaze Trençkot | Yağmurluk - Siyah (L)","kategori":"Erkek","alt_kategori":"Trençkot | Yağmurluk","renk":"Siyah","beden":"L","raf_konumu":"B-01-02","mevcut_stok":40,"kritik_stok":6},{"id":184,"urun_kodu":"M-TRNC-BLK-XL","urun_adi":"Kruvaze Trençkot | Yağmurluk - Siyah (XL)","kategori":"Erkek","alt_kategori":"Trençkot | Yağmurluk","renk":"Siyah","beden":"XL","raf_konumu":"B-01-02","mevcut_stok":12,"kritik_stok":6},{"id":185,"urun_kodu":"M-TRNC-BLK-XXL","urun_adi":"Kruvaze Trençkot | Yağmurluk - Siyah (XXL)","kategori":"Erkek","alt_kategori":"Trençkot | Yağmurluk","renk":"Siyah","beden":"XXL","raf_konumu":"B-01-02","mevcut_stok":5,"kritik_stok":6},{"id":186,"urun_kodu":"M-KNIT-NAV-S","urun_adi":"Bisiklet Yaka Kazak | Hırka - Lacivert (S)","kategori":"Erkek","alt_kategori":"Kazak | Hırka","renk":"Lacivert","beden":"S","raf_konumu":"B-01-03","mevcut_stok":20,"kritik_stok":6},{"id":187,"urun_kodu":"M-KNIT-NAV-M","urun_adi":"Bisiklet Yaka Kazak | Hırka - Lacivert (M)","kategori":"Erkek","alt_kategori":"Kazak | Hırka","renk":"Lacivert","beden":"M","raf_konumu":"B-01-03","mevcut_stok":24,"kritik_stok":6},{"id":188,"urun_kodu":"M-KNIT-NAV-L","urun_adi":"Bisiklet Yaka Kazak | Hırka - Lacivert (L)","kategori":"Erkek","alt_kategori":"Kazak | Hırka","renk":"Lacivert","beden":"L","raf_konumu":"B-01-03","mevcut_stok":28,"kritik_stok":6},{"id":189,"urun_kodu":"M-KNIT-NAV-XL","urun_adi":"Bisiklet Yaka Kazak | Hırka - Lacivert (XL)","kategori":"Erkek","alt_kategori":"Kazak | Hırka","renk":"Lacivert","beden":"XL","raf_konumu":"B-01-03","mevcut_stok":3,"kritik_stok":6},{"id":190,"urun_kodu":"M-KNIT-NAV-XXL","urun_adi":"Bisiklet Yaka Kazak | Hırka - Lacivert (XXL)","kategori":"Erkek","alt_kategori":"Kazak | Hırka","renk":"Lacivert","beden":"XXL","raf_konumu":"B-01-03","mevcut_stok":5,"kritik_stok":6},{"id":191,"urun_kodu":"M-KNIT-GRY-S","urun_adi":"Bisiklet Yaka Kazak | Hırka - Gri (S)","kategori":"Erkek","alt_kategori":"Kazak | Hırka","renk":"Gri","beden":"S","raf_konumu":"B-01-03","mevcut_stok":40,"kritik_stok":6},{"id":192,"urun_kodu":"M-KNIT-GRY-M","urun_adi":"Bisiklet Yaka Kazak | Hırka - Gri (M)","kategori":"Erkek","alt_kategori":"Kazak | Hırka","renk":"Gri","beden":"M","raf_konumu":"B-01-03","mevcut_stok":12,"kritik_stok":6},{"id":193,"urun_kodu":"M-KNIT-GRY-L","urun_adi":"Bisiklet Yaka Kazak | Hırka - Gri (L)","kategori":"Erkek","alt_kategori":"Kazak | Hırka","renk":"Gri","beden":"L","raf_konumu":"B-01-03","mevcut_stok":16,"kritik_stok":6},{"id":194,"urun_kodu":"M-KNIT-GRY-XL","urun_adi":"Bisiklet Yaka Kazak | Hırka - Gri (XL)","kategori":"Erkek","alt_kategori":"Kazak | Hırka","renk":"Gri","beden":"XL","raf_konumu":"B-01-03","mevcut_stok":20,"kritik_stok":6},{"id":195,"urun_kodu":"M-KNIT-GRY-XXL","urun_adi":"Bisiklet Yaka Kazak | Hırka - Gri (XXL)","kategori":"Erkek","alt_kategori":"Kazak | Hırka","renk":"Gri","beden":"XXL","raf_konumu":"B-01-03","mevcut_stok":5,"kritik_stok":6},{"id":196,"urun_kodu":"M-KNIT-BOR-S","urun_adi":"Bisiklet Yaka Kazak | Hırka - Bordo (S)","kategori":"Erkek","alt_kategori":"Kazak | Hırka","renk":"Bordo","beden":"S","raf_konumu":"B-01-03","mevcut_stok":3,"kritik_stok":6},{"id":197,"urun_kodu":"M-KNIT-BOR-M","urun_adi":"Bisiklet Yaka Kazak | Hırka - Bordo (M)","kategori":"Erkek","alt_kategori":"Kazak | Hırka","renk":"Bordo","beden":"M","raf_konumu":"B-01-03","mevcut_stok":32,"kritik_stok":6},{"id":198,"urun_kodu":"M-KNIT-BOR-L","urun_adi":"Bisiklet Yaka Kazak | Hırka - Bordo (L)","kategori":"Erkek","alt_kategori":"Kazak | Hırka","renk":"Bordo","beden":"L","raf_konumu":"B-01-03","mevcut_stok":36,"kritik_stok":6},{"id":199,"urun_kodu":"M-KNIT-BOR-XL","urun_adi":"Bisiklet Yaka Kazak | Hırka - Bordo (XL)","kategori":"Erkek","alt_kategori":"Kazak | Hırka","renk":"Bordo","beden":"XL","raf_konumu":"B-01-03","mevcut_stok":40,"kritik_stok":6},{"id":200,"urun_kodu":"M-KNIT-BOR-XXL","urun_adi":"Bisiklet Yaka Kazak | Hırka - Bordo (XXL)","kategori":"Erkek","alt_kategori":"Kazak | Hırka","renk":"Bordo","beden":"XXL","raf_konumu":"B-01-03","mevcut_stok":5,"kritik_stok":6},{"id":201,"urun_kodu":"M-SWT-GRY-S","urun_adi":"Fermuarlı Kapüşonlu Sweatshirt - Gri (S)","kategori":"Erkek","alt_kategori":"Sweatshirt","renk":"Gri","beden":"S","raf_konumu":"B-02-01","mevcut_stok":16,"kritik_stok":6},{"id":202,"urun_kodu":"M-SWT-GRY-M","urun_adi":"Fermuarlı Kapüşonlu Sweatshirt - Gri (M)","kategori":"Erkek","alt_kategori":"Sweatshirt","renk":"Gri","beden":"M","raf_konumu":"B-02-01","mevcut_stok":20,"kritik_stok":6},{"id":203,"urun_kodu":"M-SWT-GRY-L","urun_adi":"Fermuarlı Kapüşonlu Sweatshirt - Gri (L)","kategori":"Erkek","alt_kategori":"Sweatshirt","renk":"Gri","beden":"L","raf_konumu":"B-02-01","mevcut_stok":3,"kritik_stok":6},{"id":204,"urun_kodu":"M-SWT-GRY-XL","urun_adi":"Fermuarlı Kapüşonlu Sweatshirt - Gri (XL)","kategori":"Erkek","alt_kategori":"Sweatshirt","renk":"Gri","beden":"XL","raf_konumu":"B-02-01","mevcut_stok":28,"kritik_stok":6},{"id":205,"urun_kodu":"M-SWT-GRY-XXL","urun_adi":"Fermuarlı Kapüşonlu Sweatshirt - Gri (XXL)","kategori":"Erkek","alt_kategori":"Sweatshirt","renk":"Gri","beden":"XXL","raf_konumu":"B-02-01","mevcut_stok":5,"kritik_stok":6},{"id":206,"urun_kodu":"M-SWT-BLK-S","urun_adi":"Fermuarlı Kapüşonlu Sweatshirt - Siyah (S)","kategori":"Erkek","alt_kategori":"Sweatshirt","renk":"Siyah","beden":"S","raf_konumu":"B-02-01","mevcut_stok":36,"kritik_stok":6},{"id":207,"urun_kodu":"M-SWT-BLK-M","urun_adi":"Fermuarlı Kapüşonlu Sweatshirt - Siyah (M)","kategori":"Erkek","alt_kategori":"Sweatshirt","renk":"Siyah","beden":"M","raf_konumu":"B-02-01","mevcut_stok":40,"kritik_stok":6},{"id":208,"urun_kodu":"M-SWT-BLK-L","urun_adi":"Fermuarlı Kapüşonlu Sweatshirt - Siyah (L)","kategori":"Erkek","alt_kategori":"Sweatshirt","renk":"Siyah","beden":"L","raf_konumu":"B-02-01","mevcut_stok":12,"kritik_stok":6},{"id":209,"urun_kodu":"M-SWT-BLK-XL","urun_adi":"Fermuarlı Kapüşonlu Sweatshirt - Siyah (XL)","kategori":"Erkek","alt_kategori":"Sweatshirt","renk":"Siyah","beden":"XL","raf_konumu":"B-02-01","mevcut_stok":16,"kritik_stok":6},{"id":210,"urun_kodu":"M-SWT-BLK-XXL","urun_adi":"Fermuarlı Kapüşonlu Sweatshirt - Siyah (XXL)","kategori":"Erkek","alt_kategori":"Sweatshirt","renk":"Siyah","beden":"XXL","raf_konumu":"B-02-01","mevcut_stok":3,"kritik_stok":6},{"id":211,"urun_kodu":"M-SWT-KHA-S","urun_adi":"Fermuarlı Kapüşonlu Sweatshirt - Haki (S)","kategori":"Erkek","alt_kategori":"Sweatshirt","renk":"Haki","beden":"S","raf_konumu":"B-02-01","mevcut_stok":24,"kritik_stok":6},{"id":212,"urun_kodu":"M-SWT-KHA-M","urun_adi":"Fermuarlı Kapüşonlu Sweatshirt - Haki (M)","kategori":"Erkek","alt_kategori":"Sweatshirt","renk":"Haki","beden":"M","raf_konumu":"B-02-01","mevcut_stok":28,"kritik_stok":6},{"id":213,"urun_kodu":"M-SWT-KHA-L","urun_adi":"Fermuarlı Kapüşonlu Sweatshirt - Haki (L)","kategori":"Erkek","alt_kategori":"Sweatshirt","renk":"Haki","beden":"L","raf_konumu":"B-02-01","mevcut_stok":32,"kritik_stok":6},{"id":214,"urun_kodu":"M-SWT-KHA-XL","urun_adi":"Fermuarlı Kapüşonlu Sweatshirt - Haki (XL)","kategori":"Erkek","alt_kategori":"Sweatshirt","renk":"Haki","beden":"XL","raf_konumu":"B-02-01","mevcut_stok":36,"kritik_stok":6},{"id":215,"urun_kodu":"M-SWT-KHA-XXL","urun_adi":"Fermuarlı Kapüşonlu Sweatshirt - Haki (XXL)","kategori":"Erkek","alt_kategori":"Sweatshirt","renk":"Haki","beden":"XXL","raf_konumu":"B-02-01","mevcut_stok":5,"kritik_stok":6},{"id":216,"urun_kodu":"M-TSH-WHT-S","urun_adi":"Basic %100 Pamuklu Tişört - Beyaz (S)","kategori":"Erkek","alt_kategori":"Tişört","renk":"Beyaz","beden":"S","raf_konumu":"B-02-02","mevcut_stok":12,"kritik_stok":6},{"id":217,"urun_kodu":"M-TSH-WHT-M","urun_adi":"Basic %100 Pamuklu Tişört - Beyaz (M)","kategori":"Erkek","alt_kategori":"Tişört","renk":"Beyaz","beden":"M","raf_konumu":"B-02-02","mevcut_stok":3,"kritik_stok":6},{"id":218,"urun_kodu":"M-TSH-WHT-L","urun_adi":"Basic %100 Pamuklu Tişört - Beyaz (L)","kategori":"Erkek","alt_kategori":"Tişört","renk":"Beyaz","beden":"L","raf_konumu":"B-02-02","mevcut_stok":20,"kritik_stok":6},{"id":219,"urun_kodu":"M-TSH-WHT-XL","urun_adi":"Basic %100 Pamuklu Tişört - Beyaz (XL)","kategori":"Erkek","alt_kategori":"Tişört","renk":"Beyaz","beden":"XL","raf_konumu":"B-02-02","mevcut_stok":24,"kritik_stok":6},{"id":220,"urun_kodu":"M-TSH-WHT-XXL","urun_adi":"Basic %100 Pamuklu Tişört - Beyaz (XXL)","kategori":"Erkek","alt_kategori":"Tişört","renk":"Beyaz","beden":"XXL","raf_konumu":"B-02-02","mevcut_stok":5,"kritik_stok":6},{"id":221,"urun_kodu":"M-TSH-BLK-S","urun_adi":"Basic %100 Pamuklu Tişört - Siyah (S)","kategori":"Erkek","alt_kategori":"Tişört","renk":"Siyah","beden":"S","raf_konumu":"B-02-02","mevcut_stok":32,"kritik_stok":6},{"id":222,"urun_kodu":"M-TSH-BLK-M","urun_adi":"Basic %100 Pamuklu Tişört - Siyah (M)","kategori":"Erkek","alt_kategori":"Tişört","renk":"Siyah","beden":"M","raf_konumu":"B-02-02","mevcut_stok":36,"kritik_stok":6},{"id":223,"urun_kodu":"M-TSH-BLK-L","urun_adi":"Basic %100 Pamuklu Tişört - Siyah (L)","kategori":"Erkek","alt_kategori":"Tişört","renk":"Siyah","beden":"L","raf_konumu":"B-02-02","mevcut_stok":40,"kritik_stok":6},{"id":224,"urun_kodu":"M-TSH-BLK-XL","urun_adi":"Basic %100 Pamuklu Tişört - Siyah (XL)","kategori":"Erkek","alt_kategori":"Tişört","renk":"Siyah","beden":"XL","raf_konumu":"B-02-02","mevcut_stok":3,"kritik_stok":6},{"id":225,"urun_kodu":"M-TSH-BLK-XXL","urun_adi":"Basic %100 Pamuklu Tişört - Siyah (XXL)","kategori":"Erkek","alt_kategori":"Tişört","renk":"Siyah","beden":"XXL","raf_konumu":"B-02-02","mevcut_stok":5,"kritik_stok":6},{"id":226,"urun_kodu":"M-TSH-NAV-S","urun_adi":"Basic %100 Pamuklu Tişört - Lacivert (S)","kategori":"Erkek","alt_kategori":"Tişört","renk":"Lacivert","beden":"S","raf_konumu":"B-02-02","mevcut_stok":20,"kritik_stok":6},{"id":227,"urun_kodu":"M-TSH-NAV-M","urun_adi":"Basic %100 Pamuklu Tişört - Lacivert (M)","kategori":"Erkek","alt_kategori":"Tişört","renk":"Lacivert","beden":"M","raf_konumu":"B-02-02","mevcut_stok":24,"kritik_stok":6},{"id":228,"urun_kodu":"M-TSH-NAV-L","urun_adi":"Basic %100 Pamuklu Tişört - Lacivert (L)","kategori":"Erkek","alt_kategori":"Tişört","renk":"Lacivert","beden":"L","raf_konumu":"B-02-02","mevcut_stok":28,"kritik_stok":6},{"id":229,"urun_kodu":"M-TSH-NAV-XL","urun_adi":"Basic %100 Pamuklu Tişört - Lacivert (XL)","kategori":"Erkek","alt_kategori":"Tişört","renk":"Lacivert","beden":"XL","raf_konumu":"B-02-02","mevcut_stok":32,"kritik_stok":6},{"id":230,"urun_kodu":"M-TSH-NAV-XXL","urun_adi":"Basic %100 Pamuklu Tişört - Lacivert (XXL)","kategori":"Erkek","alt_kategori":"Tişört","renk":"Lacivert","beden":"XXL","raf_konumu":"B-02-02","mevcut_stok":5,"kritik_stok":6},{"id":231,"urun_kodu":"M-SHRT-LBLU-S","urun_adi":"Klasik Oxford Gömlek - Açık Mavi (S)","kategori":"Erkek","alt_kategori":"Gömlek","renk":"Açık Mavi","beden":"S","raf_konumu":"B-02-03","mevcut_stok":3,"kritik_stok":6},{"id":232,"urun_kodu":"M-SHRT-LBLU-M","urun_adi":"Klasik Oxford Gömlek - Açık Mavi (M)","kategori":"Erkek","alt_kategori":"Gömlek","renk":"Açık Mavi","beden":"M","raf_konumu":"B-02-03","mevcut_stok":12,"kritik_stok":6},{"id":233,"urun_kodu":"M-SHRT-LBLU-L","urun_adi":"Klasik Oxford Gömlek - Açık Mavi (L)","kategori":"Erkek","alt_kategori":"Gömlek","renk":"Açık Mavi","beden":"L","raf_konumu":"B-02-03","mevcut_stok":16,"kritik_stok":6},{"id":234,"urun_kodu":"M-SHRT-LBLU-XL","urun_adi":"Klasik Oxford Gömlek - Açık Mavi (XL)","kategori":"Erkek","alt_kategori":"Gömlek","renk":"Açık Mavi","beden":"XL","raf_konumu":"B-02-03","mevcut_stok":20,"kritik_stok":6},{"id":235,"urun_kodu":"M-SHRT-LBLU-XXL","urun_adi":"Klasik Oxford Gömlek - Açık Mavi (XXL)","kategori":"Erkek","alt_kategori":"Gömlek","renk":"Açık Mavi","beden":"XXL","raf_konumu":"B-02-03","mevcut_stok":5,"kritik_stok":6},{"id":236,"urun_kodu":"M-SHRT-WHT-S","urun_adi":"Klasik Oxford Gömlek - Beyaz (S)","kategori":"Erkek","alt_kategori":"Gömlek","renk":"Beyaz","beden":"S","raf_konumu":"B-02-03","mevcut_stok":28,"kritik_stok":6},{"id":237,"urun_kodu":"M-SHRT-WHT-M","urun_adi":"Klasik Oxford Gömlek - Beyaz (M)","kategori":"Erkek","alt_kategori":"Gömlek","renk":"Beyaz","beden":"M","raf_konumu":"B-02-03","mevcut_stok":32,"kritik_stok":6},{"id":238,"urun_kodu":"M-SHRT-WHT-L","urun_adi":"Klasik Oxford Gömlek - Beyaz (L)","kategori":"Erkek","alt_kategori":"Gömlek","renk":"Beyaz","beden":"L","raf_konumu":"B-02-03","mevcut_stok":3,"kritik_stok":6},{"id":239,"urun_kodu":"M-SHRT-WHT-XL","urun_adi":"Klasik Oxford Gömlek - Beyaz (XL)","kategori":"Erkek","alt_kategori":"Gömlek","renk":"Beyaz","beden":"XL","raf_konumu":"B-02-03","mevcut_stok":40,"kritik_stok":6},{"id":240,"urun_kodu":"M-SHRT-WHT-XXL","urun_adi":"Klasik Oxford Gömlek - Beyaz (XXL)","kategori":"Erkek","alt_kategori":"Gömlek","renk":"Beyaz","beden":"XXL","raf_konumu":"B-02-03","mevcut_stok":5,"kritik_stok":6},{"id":241,"urun_kodu":"M-JEAN-KOY-S","urun_adi":"Slim Fit Jean Pantolon - Koyu Mavi (S)","kategori":"Erkek","alt_kategori":"Jean","renk":"Koyu Mavi","beden":"S","raf_konumu":"B-03-01","mevcut_stok":16,"kritik_stok":6},{"id":242,"urun_kodu":"M-JEAN-KOY-M","urun_adi":"Slim Fit Jean Pantolon - Koyu Mavi (M)","kategori":"Erkek","alt_kategori":"Jean","renk":"Koyu Mavi","beden":"M","raf_konumu":"B-03-01","mevcut_stok":20,"kritik_stok":6},{"id":243,"urun_kodu":"M-JEAN-KOY-L","urun_adi":"Slim Fit Jean Pantolon - Koyu Mavi (L)","kategori":"Erkek","alt_kategori":"Jean","renk":"Koyu Mavi","beden":"L","raf_konumu":"B-03-01","mevcut_stok":24,"kritik_stok":6},{"id":244,"urun_kodu":"M-JEAN-KOY-XL","urun_adi":"Slim Fit Jean Pantolon - Koyu Mavi (XL)","kategori":"Erkek","alt_kategori":"Jean","renk":"Koyu Mavi","beden":"XL","raf_konumu":"B-03-01","mevcut_stok":28,"kritik_stok":6},{"id":245,"urun_kodu":"M-JEAN-KOY-XXL","urun_adi":"Slim Fit Jean Pantolon - Koyu Mavi (XXL)","kategori":"Erkek","alt_kategori":"Jean","renk":"Koyu Mavi","beden":"XXL","raf_konumu":"B-03-01","mevcut_stok":3,"kritik_stok":6},{"id":246,"urun_kodu":"M-JEAN-BDNM-S","urun_adi":"Slim Fit Jean Pantolon - Siyah Denim (S)","kategori":"Erkek","alt_kategori":"Jean","renk":"Siyah Denim","beden":"S","raf_konumu":"B-03-01","mevcut_stok":36,"kritik_stok":6},{"id":247,"urun_kodu":"M-JEAN-BDNM-M","urun_adi":"Slim Fit Jean Pantolon - Siyah Denim (M)","kategori":"Erkek","alt_kategori":"Jean","renk":"Siyah Denim","beden":"M","raf_konumu":"B-03-01","mevcut_stok":40,"kritik_stok":6},{"id":248,"urun_kodu":"M-JEAN-BDNM-L","urun_adi":"Slim Fit Jean Pantolon - Siyah Denim (L)","kategori":"Erkek","alt_kategori":"Jean","renk":"Siyah Denim","beden":"L","raf_konumu":"B-03-01","mevcut_stok":12,"kritik_stok":6},{"id":249,"urun_kodu":"M-JEAN-BDNM-XL","urun_adi":"Slim Fit Jean Pantolon - Siyah Denim (XL)","kategori":"Erkek","alt_kategori":"Jean","renk":"Siyah Denim","beden":"XL","raf_konumu":"B-03-01","mevcut_stok":16,"kritik_stok":6},{"id":250,"urun_kodu":"M-JEAN-BDNM-XXL","urun_adi":"Slim Fit Jean Pantolon - Siyah Denim (XXL)","kategori":"Erkek","alt_kategori":"Jean","renk":"Siyah Denim","beden":"XXL","raf_konumu":"B-03-01","mevcut_stok":5,"kritik_stok":6},{"id":251,"urun_kodu":"M-PNT-BEI-S","urun_adi":"Casual Chino Pantolon - Bej (S)","kategori":"Erkek","alt_kategori":"Pantolon","renk":"Bej","beden":"S","raf_konumu":"B-03-02","mevcut_stok":24,"kritik_stok":6},{"id":252,"urun_kodu":"M-PNT-BEI-M","urun_adi":"Casual Chino Pantolon - Bej (M)","kategori":"Erkek","alt_kategori":"Pantolon","renk":"Bej","beden":"M","raf_konumu":"B-03-02","mevcut_stok":3,"kritik_stok":6},{"id":253,"urun_kodu":"M-PNT-BEI-L","urun_adi":"Casual Chino Pantolon - Bej (L)","kategori":"Erkek","alt_kategori":"Pantolon","renk":"Bej","beden":"L","raf_konumu":"B-03-02","mevcut_stok":32,"kritik_stok":6},{"id":254,"urun_kodu":"M-PNT-BEI-XL","urun_adi":"Casual Chino Pantolon - Bej (XL)","kategori":"Erkek","alt_kategori":"Pantolon","renk":"Bej","beden":"XL","raf_konumu":"B-03-02","mevcut_stok":36,"kritik_stok":6},{"id":255,"urun_kodu":"M-PNT-BEI-XXL","urun_adi":"Casual Chino Pantolon - Bej (XXL)","kategori":"Erkek","alt_kategori":"Pantolon","renk":"Bej","beden":"XXL","raf_konumu":"B-03-02","mevcut_stok":5,"kritik_stok":6},{"id":256,"urun_kodu":"M-PNT-KHA-S","urun_adi":"Casual Chino Pantolon - Haki (S)","kategori":"Erkek","alt_kategori":"Pantolon","renk":"Haki","beden":"S","raf_konumu":"B-03-02","mevcut_stok":12,"kritik_stok":6},{"id":257,"urun_kodu":"M-PNT-KHA-M","urun_adi":"Casual Chino Pantolon - Haki (M)","kategori":"Erkek","alt_kategori":"Pantolon","renk":"Haki","beden":"M","raf_konumu":"B-03-02","mevcut_stok":16,"kritik_stok":6},{"id":258,"urun_kodu":"M-PNT-KHA-L","urun_adi":"Casual Chino Pantolon - Haki (L)","kategori":"Erkek","alt_kategori":"Pantolon","renk":"Haki","beden":"L","raf_konumu":"B-03-02","mevcut_stok":20,"kritik_stok":6},{"id":259,"urun_kodu":"M-PNT-KHA-XL","urun_adi":"Casual Chino Pantolon - Haki (XL)","kategori":"Erkek","alt_kategori":"Pantolon","renk":"Haki","beden":"XL","raf_konumu":"B-03-02","mevcut_stok":3,"kritik_stok":6},{"id":260,"urun_kodu":"M-PNT-KHA-XXL","urun_adi":"Casual Chino Pantolon - Haki (XXL)","kategori":"Erkek","alt_kategori":"Pantolon","renk":"Haki","beden":"XXL","raf_konumu":"B-03-02","mevcut_stok":5,"kritik_stok":6},{"id":261,"urun_kodu":"M-PNT-NAV-S","urun_adi":"Casual Chino Pantolon - Lacivert (S)","kategori":"Erkek","alt_kategori":"Pantolon","renk":"Lacivert","beden":"S","raf_konumu":"B-03-02","mevcut_stok":32,"kritik_stok":6},{"id":262,"urun_kodu":"M-PNT-NAV-M","urun_adi":"Casual Chino Pantolon - Lacivert (M)","kategori":"Erkek","alt_kategori":"Pantolon","renk":"Lacivert","beden":"M","raf_konumu":"B-03-02","mevcut_stok":36,"kritik_stok":6},{"id":263,"urun_kodu":"M-PNT-NAV-L","urun_adi":"Casual Chino Pantolon - Lacivert (L)","kategori":"Erkek","alt_kategori":"Pantolon","renk":"Lacivert","beden":"L","raf_konumu":"B-03-02","mevcut_stok":40,"kritik_stok":6},{"id":264,"urun_kodu":"M-PNT-NAV-XL","urun_adi":"Casual Chino Pantolon - Lacivert (XL)","kategori":"Erkek","alt_kategori":"Pantolon","renk":"Lacivert","beden":"XL","raf_konumu":"B-03-02","mevcut_stok":12,"kritik_stok":6},{"id":265,"urun_kodu":"M-PNT-NAV-XXL","urun_adi":"Casual Chino Pantolon - Lacivert (XXL)","kategori":"Erkek","alt_kategori":"Pantolon","renk":"Lacivert","beden":"XXL","raf_konumu":"B-03-02","mevcut_stok":5,"kritik_stok":6},{"id":266,"urun_kodu":"M-SWEAT-BLK-S","urun_adi":"Lastikli Paça Eşofman Altı - Siyah (S)","kategori":"Erkek","alt_kategori":"Eşofman Altı","renk":"Siyah","beden":"S","raf_konumu":"B-03-03","mevcut_stok":3,"kritik_stok":6},{"id":267,"urun_kodu":"M-SWEAT-BLK-M","urun_adi":"Lastikli Paça Eşofman Altı - Siyah (M)","kategori":"Erkek","alt_kategori":"Eşofman Altı","renk":"Siyah","beden":"M","raf_konumu":"B-03-03","mevcut_stok":24,"kritik_stok":6},{"id":268,"urun_kodu":"M-SWEAT-BLK-L","urun_adi":"Lastikli Paça Eşofman Altı - Siyah (L)","kategori":"Erkek","alt_kategori":"Eşofman Altı","renk":"Siyah","beden":"L","raf_konumu":"B-03-03","mevcut_stok":28,"kritik_stok":6},{"id":269,"urun_kodu":"M-SWEAT-BLK-XL","urun_adi":"Lastikli Paça Eşofman Altı - Siyah (XL)","kategori":"Erkek","alt_kategori":"Eşofman Altı","renk":"Siyah","beden":"XL","raf_konumu":"B-03-03","mevcut_stok":32,"kritik_stok":6},{"id":270,"urun_kodu":"M-SWEAT-BLK-XXL","urun_adi":"Lastikli Paça Eşofman Altı - Siyah (XXL)","kategori":"Erkek","alt_kategori":"Eşofman Altı","renk":"Siyah","beden":"XXL","raf_konumu":"B-03-03","mevcut_stok":5,"kritik_stok":6},{"id":271,"urun_kodu":"M-SWEAT-ANT-S","urun_adi":"Lastikli Paça Eşofman Altı - Antrasit (S)","kategori":"Erkek","alt_kategori":"Eşofman Altı","renk":"Antrasit","beden":"S","raf_konumu":"B-03-03","mevcut_stok":40,"kritik_stok":6},{"id":272,"urun_kodu":"M-SWEAT-ANT-M","urun_adi":"Lastikli Paça Eşofman Altı - Antrasit (M)","kategori":"Erkek","alt_kategori":"Eşofman Altı","renk":"Antrasit","beden":"M","raf_konumu":"B-03-03","mevcut_stok":12,"kritik_stok":6},{"id":273,"urun_kodu":"M-SWEAT-ANT-L","urun_adi":"Lastikli Paça Eşofman Altı - Antrasit (L)","kategori":"Erkek","alt_kategori":"Eşofman Altı","renk":"Antrasit","beden":"L","raf_konumu":"B-03-03","mevcut_stok":3,"kritik_stok":6},{"id":274,"urun_kodu":"M-SWEAT-ANT-XL","urun_adi":"Lastikli Paça Eşofman Altı - Antrasit (XL)","kategori":"Erkek","alt_kategori":"Eşofman Altı","renk":"Antrasit","beden":"XL","raf_konumu":"B-03-03","mevcut_stok":20,"kritik_stok":6},{"id":275,"urun_kodu":"M-SWEAT-ANT-XXL","urun_adi":"Lastikli Paça Eşofman Altı - Antrasit (XXL)","kategori":"Erkek","alt_kategori":"Eşofman Altı","renk":"Antrasit","beden":"XXL","raf_konumu":"B-03-03","mevcut_stok":5,"kritik_stok":6},{"id":276,"urun_kodu":"M-SPRT-ANT-S","urun_adi":"Dry-Fit Antrenman Spor Giyim - Antrasit (S)","kategori":"Erkek","alt_kategori":"Spor Giyim","renk":"Antrasit","beden":"S","raf_konumu":"B-04-01","mevcut_stok":28,"kritik_stok":6},{"id":277,"urun_kodu":"M-SPRT-ANT-M","urun_adi":"Dry-Fit Antrenman Spor Giyim - Antrasit (M)","kategori":"Erkek","alt_kategori":"Spor Giyim","renk":"Antrasit","beden":"M","raf_konumu":"B-04-01","mevcut_stok":32,"kritik_stok":6},{"id":278,"urun_kodu":"M-SPRT-ANT-L","urun_adi":"Dry-Fit Antrenman Spor Giyim - Antrasit (L)","kategori":"Erkek","alt_kategori":"Spor Giyim","renk":"Antrasit","beden":"L","raf_konumu":"B-04-01","mevcut_stok":36,"kritik_stok":6},{"id":279,"urun_kodu":"M-SPRT-ANT-XL","urun_adi":"Dry-Fit Antrenman Spor Giyim - Antrasit (XL)","kategori":"Erkek","alt_kategori":"Spor Giyim","renk":"Antrasit","beden":"XL","raf_konumu":"B-04-01","mevcut_stok":40,"kritik_stok":6},{"id":280,"urun_kodu":"M-SPRT-ANT-XXL","urun_adi":"Dry-Fit Antrenman Spor Giyim - Antrasit (XXL)","kategori":"Erkek","alt_kategori":"Spor Giyim","renk":"Antrasit","beden":"XXL","raf_konumu":"B-04-01","mevcut_stok":3,"kritik_stok":6},{"id":281,"urun_kodu":"M-SPRT-BLU-S","urun_adi":"Dry-Fit Antrenman Spor Giyim - Mavi (S)","kategori":"Erkek","alt_kategori":"Spor Giyim","renk":"Mavi","beden":"S","raf_konumu":"B-04-01","mevcut_stok":16,"kritik_stok":6},{"id":282,"urun_kodu":"M-SPRT-BLU-M","urun_adi":"Dry-Fit Antrenman Spor Giyim - Mavi (M)","kategori":"Erkek","alt_kategori":"Spor Giyim","renk":"Mavi","beden":"M","raf_konumu":"B-04-01","mevcut_stok":20,"kritik_stok":6},{"id":283,"urun_kodu":"M-SPRT-BLU-L","urun_adi":"Dry-Fit Antrenman Spor Giyim - Mavi (L)","kategori":"Erkek","alt_kategori":"Spor Giyim","renk":"Mavi","beden":"L","raf_konumu":"B-04-01","mevcut_stok":24,"kritik_stok":6},{"id":284,"urun_kodu":"M-SPRT-BLU-XL","urun_adi":"Dry-Fit Antrenman Spor Giyim - Mavi (XL)","kategori":"Erkek","alt_kategori":"Spor Giyim","renk":"Mavi","beden":"XL","raf_konumu":"B-04-01","mevcut_stok":28,"kritik_stok":6},{"id":285,"urun_kodu":"M-SPRT-BLU-XXL","urun_adi":"Dry-Fit Antrenman Spor Giyim - Mavi (XXL)","kategori":"Erkek","alt_kategori":"Spor Giyim","renk":"Mavi","beden":"XXL","raf_konumu":"B-04-01","mevcut_stok":5,"kritik_stok":6},{"id":286,"urun_kodu":"M-SUIT-BLK-S","urun_adi":"Slim Fit Klasik Takım Elbise - Siyah (S)","kategori":"Erkek","alt_kategori":"Takım Elbise","renk":"Siyah","beden":"S","raf_konumu":"B-04-02","mevcut_stok":36,"kritik_stok":6},{"id":287,"urun_kodu":"M-SUIT-BLK-M","urun_adi":"Slim Fit Klasik Takım Elbise - Siyah (M)","kategori":"Erkek","alt_kategori":"Takım Elbise","renk":"Siyah","beden":"M","raf_konumu":"B-04-02","mevcut_stok":3,"kritik_stok":6},{"id":288,"urun_kodu":"M-SUIT-BLK-L","urun_adi":"Slim Fit Klasik Takım Elbise - Siyah (L)","kategori":"Erkek","alt_kategori":"Takım Elbise","renk":"Siyah","beden":"L","raf_konumu":"B-04-02","mevcut_stok":12,"kritik_stok":6},{"id":289,"urun_kodu":"M-SUIT-BLK-XL","urun_adi":"Slim Fit Klasik Takım Elbise - Siyah (XL)","kategori":"Erkek","alt_kategori":"Takım Elbise","renk":"Siyah","beden":"XL","raf_konumu":"B-04-02","mevcut_stok":16,"kritik_stok":6},{"id":290,"urun_kodu":"M-SUIT-BLK-XXL","urun_adi":"Slim Fit Klasik Takım Elbise - Siyah (XXL)","kategori":"Erkek","alt_kategori":"Takım Elbise","renk":"Siyah","beden":"XXL","raf_konumu":"B-04-02","mevcut_stok":5,"kritik_stok":6},{"id":291,"urun_kodu":"M-SUIT-DNAV-S","urun_adi":"Slim Fit Klasik Takım Elbise - Koyu Lacivert (S)","kategori":"Erkek","alt_kategori":"Takım Elbise","renk":"Koyu Lacivert","beden":"S","raf_konumu":"B-04-02","mevcut_stok":24,"kritik_stok":6},{"id":292,"urun_kodu":"M-SUIT-DNAV-M","urun_adi":"Slim Fit Klasik Takım Elbise - Koyu Lacivert (M)","kategori":"Erkek","alt_kategori":"Takım Elbise","renk":"Koyu Lacivert","beden":"M","raf_konumu":"B-04-02","mevcut_stok":28,"kritik_stok":6},{"id":293,"urun_kodu":"M-SUIT-DNAV-L","urun_adi":"Slim Fit Klasik Takım Elbise - Koyu Lacivert (L)","kategori":"Erkek","alt_kategori":"Takım Elbise","renk":"Koyu Lacivert","beden":"L","raf_konumu":"B-04-02","mevcut_stok":32,"kritik_stok":6},{"id":294,"urun_kodu":"M-SUIT-DNAV-XL","urun_adi":"Slim Fit Klasik Takım Elbise - Koyu Lacivert (XL)","kategori":"Erkek","alt_kategori":"Takım Elbise","renk":"Koyu Lacivert","beden":"XL","raf_konumu":"B-04-02","mevcut_stok":3,"kritik_stok":6},{"id":295,"urun_kodu":"M-SUIT-DNAV-XXL","urun_adi":"Slim Fit Klasik Takım Elbise - Koyu Lacivert (XXL)","kategori":"Erkek","alt_kategori":"Takım Elbise","renk":"Koyu Lacivert","beden":"XXL","raf_konumu":"B-04-02","mevcut_stok":5,"kritik_stok":6},{"id":296,"urun_kodu":"M-SETS-ECR-S","urun_adi":"Triko Eşofman Uyumlu Set - Ekru (S)","kategori":"Erkek","alt_kategori":"Uyumlu Setler","renk":"Ekru","beden":"S","raf_konumu":"B-04-03","mevcut_stok":12,"kritik_stok":6},{"id":297,"urun_kodu":"M-SETS-ECR-M","urun_adi":"Triko Eşofman Uyumlu Set - Ekru (M)","kategori":"Erkek","alt_kategori":"Uyumlu Setler","renk":"Ekru","beden":"M","raf_konumu":"B-04-03","mevcut_stok":16,"kritik_stok":6},{"id":298,"urun_kodu":"M-SETS-ECR-L","urun_adi":"Triko Eşofman Uyumlu Set - Ekru (L)","kategori":"Erkek","alt_kategori":"Uyumlu Setler","renk":"Ekru","beden":"L","raf_konumu":"B-04-03","mevcut_stok":20,"kritik_stok":6},{"id":299,"urun_kodu":"M-SETS-ECR-XL","urun_adi":"Triko Eşofman Uyumlu Set - Ekru (XL)","kategori":"Erkek","alt_kategori":"Uyumlu Setler","renk":"Ekru","beden":"XL","raf_konumu":"B-04-03","mevcut_stok":24,"kritik_stok":6},{"id":300,"urun_kodu":"M-SETS-ECR-XXL","urun_adi":"Triko Eşofman Uyumlu Set - Ekru (XXL)","kategori":"Erkek","alt_kategori":"Uyumlu Setler","renk":"Ekru","beden":"XXL","raf_konumu":"B-04-03","mevcut_stok":5,"kritik_stok":6},{"id":301,"urun_kodu":"M-SETS-GRY-S","urun_adi":"Triko Eşofman Uyumlu Set - Gri (S)","kategori":"Erkek","alt_kategori":"Uyumlu Setler","renk":"Gri","beden":"S","raf_konumu":"B-04-03","mevcut_stok":3,"kritik_stok":6},{"id":302,"urun_kodu":"M-SETS-GRY-M","urun_adi":"Triko Eşofman Uyumlu Set - Gri (M)","kategori":"Erkek","alt_kategori":"Uyumlu Setler","renk":"Gri","beden":"M","raf_konumu":"B-04-03","mevcut_stok":36,"kritik_stok":6},{"id":303,"urun_kodu":"M-SETS-GRY-L","urun_adi":"Triko Eşofman Uyumlu Set - Gri (L)","kategori":"Erkek","alt_kategori":"Uyumlu Setler","renk":"Gri","beden":"L","raf_konumu":"B-04-03","mevcut_stok":40,"kritik_stok":6},{"id":304,"urun_kodu":"M-SETS-GRY-XL","urun_adi":"Triko Eşofman Uyumlu Set - Gri (XL)","kategori":"Erkek","alt_kategori":"Uyumlu Setler","renk":"Gri","beden":"XL","raf_konumu":"B-04-03","mevcut_stok":12,"kritik_stok":6},{"id":305,"urun_kodu":"M-SETS-GRY-XXL","urun_adi":"Triko Eşofman Uyumlu Set - Gri (XXL)","kategori":"Erkek","alt_kategori":"Uyumlu Setler","renk":"Gri","beden":"XXL","raf_konumu":"B-04-03","mevcut_stok":5,"kritik_stok":6},{"id":306,"urun_kodu":"M-SHRTB-BEI-S","urun_adi":"Kargo Cepli Keten Şort | Bermuda - Bej (S)","kategori":"Erkek","alt_kategori":"Şort | Bermuda","renk":"Bej","beden":"S","raf_konumu":"B-04-04","mevcut_stok":20,"kritik_stok":6},{"id":307,"urun_kodu":"M-SHRTB-BEI-M","urun_adi":"Kargo Cepli Keten Şort | Bermuda - Bej (M)","kategori":"Erkek","alt_kategori":"Şort | Bermuda","renk":"Bej","beden":"M","raf_konumu":"B-04-04","mevcut_stok":24,"kritik_stok":6},{"id":308,"urun_kodu":"M-SHRTB-BEI-L","urun_adi":"Kargo Cepli Keten Şort | Bermuda - Bej (L)","kategori":"Erkek","alt_kategori":"Şort | Bermuda","renk":"Bej","beden":"L","raf_konumu":"B-04-04","mevcut_stok":3,"kritik_stok":6},{"id":309,"urun_kodu":"M-SHRTB-BEI-XL","urun_adi":"Kargo Cepli Keten Şort | Bermuda - Bej (XL)","kategori":"Erkek","alt_kategori":"Şort | Bermuda","renk":"Bej","beden":"XL","raf_konumu":"B-04-04","mevcut_stok":32,"kritik_stok":6},{"id":310,"urun_kodu":"M-SHRTB-BEI-XXL","urun_adi":"Kargo Cepli Keten Şort | Bermuda - Bej (XXL)","kategori":"Erkek","alt_kategori":"Şort | Bermuda","renk":"Bej","beden":"XXL","raf_konumu":"B-04-04","mevcut_stok":5,"kritik_stok":6},{"id":311,"urun_kodu":"M-SHRTB-KHA-S","urun_adi":"Kargo Cepli Keten Şort | Bermuda - Haki (S)","kategori":"Erkek","alt_kategori":"Şort | Bermuda","renk":"Haki","beden":"S","raf_konumu":"B-04-04","mevcut_stok":40,"kritik_stok":6},{"id":312,"urun_kodu":"M-SHRTB-KHA-M","urun_adi":"Kargo Cepli Keten Şort | Bermuda - Haki (M)","kategori":"Erkek","alt_kategori":"Şort | Bermuda","renk":"Haki","beden":"M","raf_konumu":"B-04-04","mevcut_stok":12,"kritik_stok":6},{"id":313,"urun_kodu":"M-SHRTB-KHA-L","urun_adi":"Kargo Cepli Keten Şort | Bermuda - Haki (L)","kategori":"Erkek","alt_kategori":"Şort | Bermuda","renk":"Haki","beden":"L","raf_konumu":"B-04-04","mevcut_stok":16,"kritik_stok":6},{"id":314,"urun_kodu":"M-SHRTB-KHA-XL","urun_adi":"Kargo Cepli Keten Şort | Bermuda - Haki (XL)","kategori":"Erkek","alt_kategori":"Şort | Bermuda","renk":"Haki","beden":"XL","raf_konumu":"B-04-04","mevcut_stok":20,"kritik_stok":6},{"id":315,"urun_kodu":"M-SHRTB-KHA-XXL","urun_adi":"Kargo Cepli Keten Şort | Bermuda - Haki (XXL)","kategori":"Erkek","alt_kategori":"Şort | Bermuda","renk":"Haki","beden":"XXL","raf_konumu":"B-04-04","mevcut_stok":3,"kritik_stok":6},{"id":316,"urun_kodu":"K-COAT-NAV-3-4Y","urun_adi":"Dinozor Baskılı Şişme Çocuk Mont - Lacivert (3-4Y)","kategori":"Çocuk","alt_kategori":"Mont | Ceket","renk":"Lacivert","beden":"3-4Y","raf_konumu":"C-01-01","mevcut_stok":28,"kritik_stok":6},{"id":317,"urun_kodu":"K-COAT-NAV-5-6Y","urun_adi":"Dinozor Baskılı Şişme Çocuk Mont - Lacivert (5-6Y)","kategori":"Çocuk","alt_kategori":"Mont | Ceket","renk":"Lacivert","beden":"5-6Y","raf_konumu":"C-01-01","mevcut_stok":32,"kritik_stok":6},{"id":318,"urun_kodu":"K-COAT-NAV-7-8Y","urun_adi":"Dinozor Baskılı Şişme Çocuk Mont - Lacivert (7-8Y)","kategori":"Çocuk","alt_kategori":"Mont | Ceket","renk":"Lacivert","beden":"7-8Y","raf_konumu":"C-01-01","mevcut_stok":36,"kritik_stok":6},{"id":319,"urun_kodu":"K-COAT-NAV-9-10Y","urun_adi":"Dinozor Baskılı Şişme Çocuk Mont - Lacivert (9-10Y)","kategori":"Çocuk","alt_kategori":"Mont | Ceket","renk":"Lacivert","beden":"9-10Y","raf_konumu":"C-01-01","mevcut_stok":40,"kritik_stok":6},{"id":320,"urun_kodu":"K-COAT-NAV-11-12Y","urun_adi":"Dinozor Baskılı Şişme Çocuk Mont - Lacivert (11-12Y)","kategori":"Çocuk","alt_kategori":"Mont | Ceket","renk":"Lacivert","beden":"11-12Y","raf_konumu":"C-01-01","mevcut_stok":5,"kritik_stok":6},{"id":321,"urun_kodu":"K-COAT-YEL-3-4Y","urun_adi":"Dinozor Baskılı Şişme Çocuk Mont - Sarı (3-4Y)","kategori":"Çocuk","alt_kategori":"Mont | Ceket","renk":"Sarı","beden":"3-4Y","raf_konumu":"C-01-01","mevcut_stok":16,"kritik_stok":6},{"id":322,"urun_kodu":"K-COAT-YEL-5-6Y","urun_adi":"Dinozor Baskılı Şişme Çocuk Mont - Sarı (5-6Y)","kategori":"Çocuk","alt_kategori":"Mont | Ceket","renk":"Sarı","beden":"5-6Y","raf_konumu":"C-01-01","mevcut_stok":3,"kritik_stok":6},{"id":323,"urun_kodu":"K-COAT-YEL-7-8Y","urun_adi":"Dinozor Baskılı Şişme Çocuk Mont - Sarı (7-8Y)","kategori":"Çocuk","alt_kategori":"Mont | Ceket","renk":"Sarı","beden":"7-8Y","raf_konumu":"C-01-01","mevcut_stok":24,"kritik_stok":6},{"id":324,"urun_kodu":"K-COAT-YEL-9-10Y","urun_adi":"Dinozor Baskılı Şişme Çocuk Mont - Sarı (9-10Y)","kategori":"Çocuk","alt_kategori":"Mont | Ceket","renk":"Sarı","beden":"9-10Y","raf_konumu":"C-01-01","mevcut_stok":28,"kritik_stok":6},{"id":325,"urun_kodu":"K-COAT-YEL-11-12Y","urun_adi":"Dinozor Baskılı Şişme Çocuk Mont - Sarı (11-12Y)","kategori":"Çocuk","alt_kategori":"Mont | Ceket","renk":"Sarı","beden":"11-12Y","raf_konumu":"C-01-01","mevcut_stok":5,"kritik_stok":6},{"id":326,"urun_kodu":"K-SWT-RED-3-4Y","urun_adi":"Kapüşonlu Kanguru Cepli Sweat - Kırmızı (3-4Y)","kategori":"Çocuk","alt_kategori":"Sweatshirt","renk":"Kırmızı","beden":"3-4Y","raf_konumu":"C-01-02","mevcut_stok":36,"kritik_stok":6},{"id":327,"urun_kodu":"K-SWT-RED-5-6Y","urun_adi":"Kapüşonlu Kanguru Cepli Sweat - Kırmızı (5-6Y)","kategori":"Çocuk","alt_kategori":"Sweatshirt","renk":"Kırmızı","beden":"5-6Y","raf_konumu":"C-01-02","mevcut_stok":40,"kritik_stok":6},{"id":328,"urun_kodu":"K-SWT-RED-7-8Y","urun_adi":"Kapüşonlu Kanguru Cepli Sweat - Kırmızı (7-8Y)","kategori":"Çocuk","alt_kategori":"Sweatshirt","renk":"Kırmızı","beden":"7-8Y","raf_konumu":"C-01-02","mevcut_stok":12,"kritik_stok":6},{"id":329,"urun_kodu":"K-SWT-RED-9-10Y","urun_adi":"Kapüşonlu Kanguru Cepli Sweat - Kırmızı (9-10Y)","kategori":"Çocuk","alt_kategori":"Sweatshirt","renk":"Kırmızı","beden":"9-10Y","raf_konumu":"C-01-02","mevcut_stok":3,"kritik_stok":6},{"id":330,"urun_kodu":"K-SWT-RED-11-12Y","urun_adi":"Kapüşonlu Kanguru Cepli Sweat - Kırmızı (11-12Y)","kategori":"Çocuk","alt_kategori":"Sweatshirt","renk":"Kırmızı","beden":"11-12Y","raf_konumu":"C-01-02","mevcut_stok":5,"kritik_stok":6},{"id":331,"urun_kodu":"K-SWT-GRY-3-4Y","urun_adi":"Kapüşonlu Kanguru Cepli Sweat - Gri (3-4Y)","kategori":"Çocuk","alt_kategori":"Sweatshirt","renk":"Gri","beden":"3-4Y","raf_konumu":"C-01-02","mevcut_stok":24,"kritik_stok":6},{"id":332,"urun_kodu":"K-SWT-GRY-5-6Y","urun_adi":"Kapüşonlu Kanguru Cepli Sweat - Gri (5-6Y)","kategori":"Çocuk","alt_kategori":"Sweatshirt","renk":"Gri","beden":"5-6Y","raf_konumu":"C-01-02","mevcut_stok":28,"kritik_stok":6},{"id":333,"urun_kodu":"K-SWT-GRY-7-8Y","urun_adi":"Kapüşonlu Kanguru Cepli Sweat - Gri (7-8Y)","kategori":"Çocuk","alt_kategori":"Sweatshirt","renk":"Gri","beden":"7-8Y","raf_konumu":"C-01-02","mevcut_stok":32,"kritik_stok":6},{"id":334,"urun_kodu":"K-SWT-GRY-9-10Y","urun_adi":"Kapüşonlu Kanguru Cepli Sweat - Gri (9-10Y)","kategori":"Çocuk","alt_kategori":"Sweatshirt","renk":"Gri","beden":"9-10Y","raf_konumu":"C-01-02","mevcut_stok":36,"kritik_stok":6},{"id":335,"urun_kodu":"K-SWT-GRY-11-12Y","urun_adi":"Kapüşonlu Kanguru Cepli Sweat - Gri (11-12Y)","kategori":"Çocuk","alt_kategori":"Sweatshirt","renk":"Gri","beden":"11-12Y","raf_konumu":"C-01-02","mevcut_stok":5,"kritik_stok":6},{"id":336,"urun_kodu":"K-TSH-WHT-3-4Y","urun_adi":"Baskılı Organik Çocuk Tişört - Beyaz (3-4Y)","kategori":"Çocuk","alt_kategori":"Tişört","renk":"Beyaz","beden":"3-4Y","raf_konumu":"C-01-03","mevcut_stok":3,"kritik_stok":6},{"id":337,"urun_kodu":"K-TSH-WHT-5-6Y","urun_adi":"Baskılı Organik Çocuk Tişört - Beyaz (5-6Y)","kategori":"Çocuk","alt_kategori":"Tişört","renk":"Beyaz","beden":"5-6Y","raf_konumu":"C-01-03","mevcut_stok":16,"kritik_stok":6},{"id":338,"urun_kodu":"K-TSH-WHT-7-8Y","urun_adi":"Baskılı Organik Çocuk Tişört - Beyaz (7-8Y)","kategori":"Çocuk","alt_kategori":"Tişört","renk":"Beyaz","beden":"7-8Y","raf_konumu":"C-01-03","mevcut_stok":20,"kritik_stok":6},{"id":339,"urun_kodu":"K-TSH-WHT-9-10Y","urun_adi":"Baskılı Organik Çocuk Tişört - Beyaz (9-10Y)","kategori":"Çocuk","alt_kategori":"Tişört","renk":"Beyaz","beden":"9-10Y","raf_konumu":"C-01-03","mevcut_stok":24,"kritik_stok":6},{"id":340,"urun_kodu":"K-TSH-WHT-11-12Y","urun_adi":"Baskılı Organik Çocuk Tişört - Beyaz (11-12Y)","kategori":"Çocuk","alt_kategori":"Tişört","renk":"Beyaz","beden":"11-12Y","raf_konumu":"C-01-03","mevcut_stok":5,"kritik_stok":6},{"id":341,"urun_kodu":"K-TSH-BLU-3-4Y","urun_adi":"Baskılı Organik Çocuk Tişört - Mavi (3-4Y)","kategori":"Çocuk","alt_kategori":"Tişört","renk":"Mavi","beden":"3-4Y","raf_konumu":"C-01-03","mevcut_stok":32,"kritik_stok":6},{"id":342,"urun_kodu":"K-TSH-BLU-5-6Y","urun_adi":"Baskılı Organik Çocuk Tişört - Mavi (5-6Y)","kategori":"Çocuk","alt_kategori":"Tişört","renk":"Mavi","beden":"5-6Y","raf_konumu":"C-01-03","mevcut_stok":36,"kritik_stok":6},{"id":343,"urun_kodu":"K-TSH-BLU-7-8Y","urun_adi":"Baskılı Organik Çocuk Tişört - Mavi (7-8Y)","kategori":"Çocuk","alt_kategori":"Tişört","renk":"Mavi","beden":"7-8Y","raf_konumu":"C-01-03","mevcut_stok":3,"kritik_stok":6},{"id":344,"urun_kodu":"K-TSH-BLU-9-10Y","urun_adi":"Baskılı Organik Çocuk Tişört - Mavi (9-10Y)","kategori":"Çocuk","alt_kategori":"Tişört","renk":"Mavi","beden":"9-10Y","raf_konumu":"C-01-03","mevcut_stok":12,"kritik_stok":6},{"id":345,"urun_kodu":"K-TSH-BLU-11-12Y","urun_adi":"Baskılı Organik Çocuk Tişört - Mavi (11-12Y)","kategori":"Çocuk","alt_kategori":"Tişört","renk":"Mavi","beden":"11-12Y","raf_konumu":"C-01-03","mevcut_stok":5,"kritik_stok":6},{"id":346,"urun_kodu":"K-TRK-MGRY-3-4Y","urun_adi":"2li Pamuklu Eşofman Takımı - Gri Melanj (3-4Y)","kategori":"Çocuk","alt_kategori":"Eşofman","renk":"Gri Melanj","beden":"3-4Y","raf_konumu":"C-02-01","mevcut_stok":20,"kritik_stok":6},{"id":347,"urun_kodu":"K-TRK-MGRY-5-6Y","urun_adi":"2li Pamuklu Eşofman Takımı - Gri Melanj (5-6Y)","kategori":"Çocuk","alt_kategori":"Eşofman","renk":"Gri Melanj","beden":"5-6Y","raf_konumu":"C-02-01","mevcut_stok":24,"kritik_stok":6},{"id":348,"urun_kodu":"K-TRK-MGRY-7-8Y","urun_adi":"2li Pamuklu Eşofman Takımı - Gri Melanj (7-8Y)","kategori":"Çocuk","alt_kategori":"Eşofman","renk":"Gri Melanj","beden":"7-8Y","raf_konumu":"C-02-01","mevcut_stok":28,"kritik_stok":6},{"id":349,"urun_kodu":"K-TRK-MGRY-9-10Y","urun_adi":"2li Pamuklu Eşofman Takımı - Gri Melanj (9-10Y)","kategori":"Çocuk","alt_kategori":"Eşofman","renk":"Gri Melanj","beden":"9-10Y","raf_konumu":"C-02-01","mevcut_stok":32,"kritik_stok":6},{"id":350,"urun_kodu":"K-TRK-MGRY-11-12Y","urun_adi":"2li Pamuklu Eşofman Takımı - Gri Melanj (11-12Y)","kategori":"Çocuk","alt_kategori":"Eşofman","renk":"Gri Melanj","beden":"11-12Y","raf_konumu":"C-02-01","mevcut_stok":3,"kritik_stok":6},{"id":351,"urun_kodu":"K-TRK-NAV-3-4Y","urun_adi":"2li Pamuklu Eşofman Takımı - Lacivert (3-4Y)","kategori":"Çocuk","alt_kategori":"Eşofman","renk":"Lacivert","beden":"3-4Y","raf_konumu":"C-02-01","mevcut_stok":40,"kritik_stok":6},{"id":352,"urun_kodu":"K-TRK-NAV-5-6Y","urun_adi":"2li Pamuklu Eşofman Takımı - Lacivert (5-6Y)","kategori":"Çocuk","alt_kategori":"Eşofman","renk":"Lacivert","beden":"5-6Y","raf_konumu":"C-02-01","mevcut_stok":12,"kritik_stok":6},{"id":353,"urun_kodu":"K-TRK-NAV-7-8Y","urun_adi":"2li Pamuklu Eşofman Takımı - Lacivert (7-8Y)","kategori":"Çocuk","alt_kategori":"Eşofman","renk":"Lacivert","beden":"7-8Y","raf_konumu":"C-02-01","mevcut_stok":16,"kritik_stok":6},{"id":354,"urun_kodu":"K-TRK-NAV-9-10Y","urun_adi":"2li Pamuklu Eşofman Takımı - Lacivert (9-10Y)","kategori":"Çocuk","alt_kategori":"Eşofman","renk":"Lacivert","beden":"9-10Y","raf_konumu":"C-02-01","mevcut_stok":20,"kritik_stok":6},{"id":355,"urun_kodu":"K-TRK-NAV-11-12Y","urun_adi":"2li Pamuklu Eşofman Takımı - Lacivert (11-12Y)","kategori":"Çocuk","alt_kategori":"Eşofman","renk":"Lacivert","beden":"11-12Y","raf_konumu":"C-02-01","mevcut_stok":5,"kritik_stok":6},{"id":356,"urun_kodu":"K-PJM-BLU-3-4Y","urun_adi":"Baskılı Pamuklu Pijama Takımı - Mavi (3-4Y)","kategori":"Çocuk","alt_kategori":"Pijama","renk":"Mavi","beden":"3-4Y","raf_konumu":"C-02-02","mevcut_stok":28,"kritik_stok":6},{"id":357,"urun_kodu":"K-PJM-BLU-5-6Y","urun_adi":"Baskılı Pamuklu Pijama Takımı - Mavi (5-6Y)","kategori":"Çocuk","alt_kategori":"Pijama","renk":"Mavi","beden":"5-6Y","raf_konumu":"C-02-02","mevcut_stok":3,"kritik_stok":6},{"id":358,"urun_kodu":"K-PJM-BLU-7-8Y","urun_adi":"Baskılı Pamuklu Pijama Takımı - Mavi (7-8Y)","kategori":"Çocuk","alt_kategori":"Pijama","renk":"Mavi","beden":"7-8Y","raf_konumu":"C-02-02","mevcut_stok":36,"kritik_stok":6},{"id":359,"urun_kodu":"K-PJM-BLU-9-10Y","urun_adi":"Baskılı Pamuklu Pijama Takımı - Mavi (9-10Y)","kategori":"Çocuk","alt_kategori":"Pijama","renk":"Mavi","beden":"9-10Y","raf_konumu":"C-02-02","mevcut_stok":40,"kritik_stok":6},{"id":360,"urun_kodu":"K-PJM-BLU-11-12Y","urun_adi":"Baskılı Pamuklu Pijama Takımı - Mavi (11-12Y)","kategori":"Çocuk","alt_kategori":"Pijama","renk":"Mavi","beden":"11-12Y","raf_konumu":"C-02-02","mevcut_stok":5,"kritik_stok":6},{"id":361,"urun_kodu":"K-PJM-GRN-3-4Y","urun_adi":"Baskılı Pamuklu Pijama Takımı - Yeşil (3-4Y)","kategori":"Çocuk","alt_kategori":"Pijama","renk":"Yeşil","beden":"3-4Y","raf_konumu":"C-02-02","mevcut_stok":16,"kritik_stok":6},{"id":362,"urun_kodu":"K-PJM-GRN-5-6Y","urun_adi":"Baskılı Pamuklu Pijama Takımı - Yeşil (5-6Y)","kategori":"Çocuk","alt_kategori":"Pijama","renk":"Yeşil","beden":"5-6Y","raf_konumu":"C-02-02","mevcut_stok":20,"kritik_stok":6},{"id":363,"urun_kodu":"K-PJM-GRN-7-8Y","urun_adi":"Baskılı Pamuklu Pijama Takımı - Yeşil (7-8Y)","kategori":"Çocuk","alt_kategori":"Pijama","renk":"Yeşil","beden":"7-8Y","raf_konumu":"C-02-02","mevcut_stok":24,"kritik_stok":6},{"id":364,"urun_kodu":"K-PJM-GRN-9-10Y","urun_adi":"Baskılı Pamuklu Pijama Takımı - Yeşil (9-10Y)","kategori":"Çocuk","alt_kategori":"Pijama","renk":"Yeşil","beden":"9-10Y","raf_konumu":"C-02-02","mevcut_stok":3,"kritik_stok":6},{"id":365,"urun_kodu":"K-PJM-GRN-11-12Y","urun_adi":"Baskılı Pamuklu Pijama Takımı - Yeşil (11-12Y)","kategori":"Çocuk","alt_kategori":"Pijama","renk":"Yeşil","beden":"11-12Y","raf_konumu":"C-02-02","mevcut_stok":5,"kritik_stok":6},{"id":366,"urun_kodu":"B-RMP-WHT-0-3M","urun_adi":"Peluş Kulaklı Bebek Tulum - Beyaz (0-3M)","kategori":"Bebek","alt_kategori":"Tulum","renk":"Beyaz","beden":"0-3M","raf_konumu":"D-01-01","mevcut_stok":36,"kritik_stok":6},{"id":367,"urun_kodu":"B-RMP-WHT-3-6M","urun_adi":"Peluş Kulaklı Bebek Tulum - Beyaz (3-6M)","kategori":"Bebek","alt_kategori":"Tulum","renk":"Beyaz","beden":"3-6M","raf_konumu":"D-01-01","mevcut_stok":40,"kritik_stok":6},{"id":368,"urun_kodu":"B-RMP-WHT-6-9M","urun_adi":"Peluş Kulaklı Bebek Tulum - Beyaz (6-9M)","kategori":"Bebek","alt_kategori":"Tulum","renk":"Beyaz","beden":"6-9M","raf_konumu":"D-01-01","mevcut_stok":12,"kritik_stok":6},{"id":369,"urun_kodu":"B-RMP-WHT-9-12M","urun_adi":"Peluş Kulaklı Bebek Tulum - Beyaz (9-12M)","kategori":"Bebek","alt_kategori":"Tulum","renk":"Beyaz","beden":"9-12M","raf_konumu":"D-01-01","mevcut_stok":16,"kritik_stok":6},{"id":370,"urun_kodu":"B-RMP-WHT-12-18M","urun_adi":"Peluş Kulaklı Bebek Tulum - Beyaz (12-18M)","kategori":"Bebek","alt_kategori":"Tulum","renk":"Beyaz","beden":"12-18M","raf_konumu":"D-01-01","mevcut_stok":5,"kritik_stok":6},{"id":371,"urun_kodu":"B-RMP-LBLU-0-3M","urun_adi":"Peluş Kulaklı Bebek Tulum - Açık Mavi (0-3M)","kategori":"Bebek","alt_kategori":"Tulum","renk":"Açık Mavi","beden":"0-3M","raf_konumu":"D-01-01","mevcut_stok":3,"kritik_stok":6},{"id":372,"urun_kodu":"B-RMP-LBLU-3-6M","urun_adi":"Peluş Kulaklı Bebek Tulum - Açık Mavi (3-6M)","kategori":"Bebek","alt_kategori":"Tulum","renk":"Açık Mavi","beden":"3-6M","raf_konumu":"D-01-01","mevcut_stok":28,"kritik_stok":6},{"id":373,"urun_kodu":"B-RMP-LBLU-6-9M","urun_adi":"Peluş Kulaklı Bebek Tulum - Açık Mavi (6-9M)","kategori":"Bebek","alt_kategori":"Tulum","renk":"Açık Mavi","beden":"6-9M","raf_konumu":"D-01-01","mevcut_stok":32,"kritik_stok":6},{"id":374,"urun_kodu":"B-RMP-LBLU-9-12M","urun_adi":"Peluş Kulaklı Bebek Tulum - Açık Mavi (9-12M)","kategori":"Bebek","alt_kategori":"Tulum","renk":"Açık Mavi","beden":"9-12M","raf_konumu":"D-01-01","mevcut_stok":36,"kritik_stok":6},{"id":375,"urun_kodu":"B-RMP-LBLU-12-18M","urun_adi":"Peluş Kulaklı Bebek Tulum - Açık Mavi (12-18M)","kategori":"Bebek","alt_kategori":"Tulum","renk":"Açık Mavi","beden":"12-18M","raf_konumu":"D-01-01","mevcut_stok":5,"kritik_stok":6},{"id":376,"urun_kodu":"B-RMP-PNK-0-3M","urun_adi":"Peluş Kulaklı Bebek Tulum - Toz Pembe (0-3M)","kategori":"Bebek","alt_kategori":"Tulum","renk":"Toz Pembe","beden":"0-3M","raf_konumu":"D-01-01","mevcut_stok":12,"kritik_stok":6},{"id":377,"urun_kodu":"B-RMP-PNK-3-6M","urun_adi":"Peluş Kulaklı Bebek Tulum - Toz Pembe (3-6M)","kategori":"Bebek","alt_kategori":"Tulum","renk":"Toz Pembe","beden":"3-6M","raf_konumu":"D-01-01","mevcut_stok":16,"kritik_stok":6},{"id":378,"urun_kodu":"B-RMP-PNK-6-9M","urun_adi":"Peluş Kulaklı Bebek Tulum - Toz Pembe (6-9M)","kategori":"Bebek","alt_kategori":"Tulum","renk":"Toz Pembe","beden":"6-9M","raf_konumu":"D-01-01","mevcut_stok":3,"kritik_stok":6},{"id":379,"urun_kodu":"B-RMP-PNK-9-12M","urun_adi":"Peluş Kulaklı Bebek Tulum - Toz Pembe (9-12M)","kategori":"Bebek","alt_kategori":"Tulum","renk":"Toz Pembe","beden":"9-12M","raf_konumu":"D-01-01","mevcut_stok":24,"kritik_stok":6},{"id":380,"urun_kodu":"B-RMP-PNK-12-18M","urun_adi":"Peluş Kulaklı Bebek Tulum - Toz Pembe (12-18M)","kategori":"Bebek","alt_kategori":"Tulum","renk":"Toz Pembe","beden":"12-18M","raf_konumu":"D-01-01","mevcut_stok":5,"kritik_stok":6},{"id":381,"urun_kodu":"B-BDY-MLT-0-3M","urun_adi":"3lü Organik Pamuklu Body Set - Renkli (0-3M)","kategori":"Bebek","alt_kategori":"Body","renk":"Renkli","beden":"0-3M","raf_konumu":"D-01-02","mevcut_stok":32,"kritik_stok":6},{"id":382,"urun_kodu":"B-BDY-MLT-3-6M","urun_adi":"3lü Organik Pamuklu Body Set - Renkli (3-6M)","kategori":"Bebek","alt_kategori":"Body","renk":"Renkli","beden":"3-6M","raf_konumu":"D-01-02","mevcut_stok":36,"kritik_stok":6},{"id":383,"urun_kodu":"B-BDY-MLT-6-9M","urun_adi":"3lü Organik Pamuklu Body Set - Renkli (6-9M)","kategori":"Bebek","alt_kategori":"Body","renk":"Renkli","beden":"6-9M","raf_konumu":"D-01-02","mevcut_stok":40,"kritik_stok":6},{"id":384,"urun_kodu":"B-BDY-MLT-9-12M","urun_adi":"3lü Organik Pamuklu Body Set - Renkli (9-12M)","kategori":"Bebek","alt_kategori":"Body","renk":"Renkli","beden":"9-12M","raf_konumu":"D-01-02","mevcut_stok":12,"kritik_stok":6},{"id":385,"urun_kodu":"B-BDY-MLT-12-18M","urun_adi":"3lü Organik Pamuklu Body Set - Renkli (12-18M)","kategori":"Bebek","alt_kategori":"Body","renk":"Renkli","beden":"12-18M","raf_konumu":"D-01-02","mevcut_stok":3,"kritik_stok":6},{"id":386,"urun_kodu":"B-BDY-PST-0-3M","urun_adi":"3lü Organik Pamuklu Body Set - Pastel (0-3M)","kategori":"Bebek","alt_kategori":"Body","renk":"Pastel","beden":"0-3M","raf_konumu":"D-01-02","mevcut_stok":20,"kritik_stok":6},{"id":387,"urun_kodu":"B-BDY-PST-3-6M","urun_adi":"3lü Organik Pamuklu Body Set - Pastel (3-6M)","kategori":"Bebek","alt_kategori":"Body","renk":"Pastel","beden":"3-6M","raf_konumu":"D-01-02","mevcut_stok":24,"kritik_stok":6},{"id":388,"urun_kodu":"B-BDY-PST-6-9M","urun_adi":"3lü Organik Pamuklu Body Set - Pastel (6-9M)","kategori":"Bebek","alt_kategori":"Body","renk":"Pastel","beden":"6-9M","raf_konumu":"D-01-02","mevcut_stok":28,"kritik_stok":6},{"id":389,"urun_kodu":"B-BDY-PST-9-12M","urun_adi":"3lü Organik Pamuklu Body Set - Pastel (9-12M)","kategori":"Bebek","alt_kategori":"Body","renk":"Pastel","beden":"9-12M","raf_konumu":"D-01-02","mevcut_stok":32,"kritik_stok":6},{"id":390,"urun_kodu":"B-BDY-PST-12-18M","urun_adi":"3lü Organik Pamuklu Body Set - Pastel (12-18M)","kategori":"Bebek","alt_kategori":"Body","renk":"Pastel","beden":"12-18M","raf_konumu":"D-01-02","mevcut_stok":5,"kritik_stok":6},{"id":391,"urun_kodu":"B-PNT-GRY-0-3M","urun_adi":"Patikli Yumuşak Bebek Pantolon - Gri (0-3M)","kategori":"Bebek","alt_kategori":"Pantolon","renk":"Gri","beden":"0-3M","raf_konumu":"D-02-01","mevcut_stok":40,"kritik_stok":6},{"id":392,"urun_kodu":"B-PNT-GRY-3-6M","urun_adi":"Patikli Yumuşak Bebek Pantolon - Gri (3-6M)","kategori":"Bebek","alt_kategori":"Pantolon","renk":"Gri","beden":"3-6M","raf_konumu":"D-02-01","mevcut_stok":3,"kritik_stok":6},{"id":393,"urun_kodu":"B-PNT-GRY-6-9M","urun_adi":"Patikli Yumuşak Bebek Pantolon - Gri (6-9M)","kategori":"Bebek","alt_kategori":"Pantolon","renk":"Gri","beden":"6-9M","raf_konumu":"D-02-01","mevcut_stok":16,"kritik_stok":6},{"id":394,"urun_kodu":"B-PNT-GRY-9-12M","urun_adi":"Patikli Yumuşak Bebek Pantolon - Gri (9-12M)","kategori":"Bebek","alt_kategori":"Pantolon","renk":"Gri","beden":"9-12M","raf_konumu":"D-02-01","mevcut_stok":20,"kritik_stok":6},{"id":395,"urun_kodu":"B-PNT-GRY-12-18M","urun_adi":"Patikli Yumuşak Bebek Pantolon - Gri (12-18M)","kategori":"Bebek","alt_kategori":"Pantolon","renk":"Gri","beden":"12-18M","raf_konumu":"D-02-01","mevcut_stok":5,"kritik_stok":6},{"id":396,"urun_kodu":"B-PNT-ECR-0-3M","urun_adi":"Patikli Yumuşak Bebek Pantolon - Ekru (0-3M)","kategori":"Bebek","alt_kategori":"Pantolon","renk":"Ekru","beden":"0-3M","raf_konumu":"D-02-01","mevcut_stok":28,"kritik_stok":6},{"id":397,"urun_kodu":"B-PNT-ECR-3-6M","urun_adi":"Patikli Yumuşak Bebek Pantolon - Ekru (3-6M)","kategori":"Bebek","alt_kategori":"Pantolon","renk":"Ekru","beden":"3-6M","raf_konumu":"D-02-01","mevcut_stok":32,"kritik_stok":6},{"id":398,"urun_kodu":"B-PNT-ECR-6-9M","urun_adi":"Patikli Yumuşak Bebek Pantolon - Ekru (6-9M)","kategori":"Bebek","alt_kategori":"Pantolon","renk":"Ekru","beden":"6-9M","raf_konumu":"D-02-01","mevcut_stok":36,"kritik_stok":6},{"id":399,"urun_kodu":"B-PNT-ECR-9-12M","urun_adi":"Patikli Yumuşak Bebek Pantolon - Ekru (9-12M)","kategori":"Bebek","alt_kategori":"Pantolon","renk":"Ekru","beden":"9-12M","raf_konumu":"D-02-01","mevcut_stok":3,"kritik_stok":6},{"id":400,"urun_kodu":"B-PNT-ECR-12-18M","urun_adi":"Patikli Yumuşak Bebek Pantolon - Ekru (12-18M)","kategori":"Bebek","alt_kategori":"Pantolon","renk":"Ekru","beden":"12-18M","raf_konumu":"D-02-01","mevcut_stok":5,"kritik_stok":6},{"id":401,"urun_kodu":"B-SWT-YEL-0-3M","urun_adi":"Düğmeli Polar Bebek Hırka - Sarı (0-3M)","kategori":"Bebek","alt_kategori":"Hırka","renk":"Sarı","beden":"0-3M","raf_konumu":"D-02-02","mevcut_stok":16,"kritik_stok":6},{"id":402,"urun_kodu":"B-SWT-YEL-3-6M","urun_adi":"Düğmeli Polar Bebek Hırka - Sarı (3-6M)","kategori":"Bebek","alt_kategori":"Hırka","renk":"Sarı","beden":"3-6M","raf_konumu":"D-02-02","mevcut_stok":20,"kritik_stok":6},{"id":403,"urun_kodu":"B-SWT-YEL-6-9M","urun_adi":"Düğmeli Polar Bebek Hırka - Sarı (6-9M)","kategori":"Bebek","alt_kategori":"Hırka","renk":"Sarı","beden":"6-9M","raf_konumu":"D-02-02","mevcut_stok":24,"kritik_stok":6},{"id":404,"urun_kodu":"B-SWT-YEL-9-12M","urun_adi":"Düğmeli Polar Bebek Hırka - Sarı (9-12M)","kategori":"Bebek","alt_kategori":"Hırka","renk":"Sarı","beden":"9-12M","raf_konumu":"D-02-02","mevcut_stok":28,"kritik_stok":6},{"id":405,"urun_kodu":"B-SWT-YEL-12-18M","urun_adi":"Düğmeli Polar Bebek Hırka - Sarı (12-18M)","kategori":"Bebek","alt_kategori":"Hırka","renk":"Sarı","beden":"12-18M","raf_konumu":"D-02-02","mevcut_stok":5,"kritik_stok":6},{"id":406,"urun_kodu":"B-SWT-BLU-0-3M","urun_adi":"Düğmeli Polar Bebek Hırka - Mavi (0-3M)","kategori":"Bebek","alt_kategori":"Hırka","renk":"Mavi","beden":"0-3M","raf_konumu":"D-02-02","mevcut_stok":3,"kritik_stok":6},{"id":407,"urun_kodu":"B-SWT-BLU-3-6M","urun_adi":"Düğmeli Polar Bebek Hırka - Mavi (3-6M)","kategori":"Bebek","alt_kategori":"Hırka","renk":"Mavi","beden":"3-6M","raf_konumu":"D-02-02","mevcut_stok":40,"kritik_stok":6},{"id":408,"urun_kodu":"B-SWT-BLU-6-9M","urun_adi":"Düğmeli Polar Bebek Hırka - Mavi (6-9M)","kategori":"Bebek","alt_kategori":"Hırka","renk":"Mavi","beden":"6-9M","raf_konumu":"D-02-02","mevcut_stok":12,"kritik_stok":6},{"id":409,"urun_kodu":"B-SWT-BLU-9-12M","urun_adi":"Düğmeli Polar Bebek Hırka - Mavi (9-12M)","kategori":"Bebek","alt_kategori":"Hırka","renk":"Mavi","beden":"9-12M","raf_konumu":"D-02-02","mevcut_stok":16,"kritik_stok":6},{"id":410,"urun_kodu":"B-SWT-BLU-12-18M","urun_adi":"Düğmeli Polar Bebek Hırka - Mavi (12-18M)","kategori":"Bebek","alt_kategori":"Hırka","renk":"Mavi","beden":"12-18M","raf_konumu":"D-02-02","mevcut_stok":5,"kritik_stok":6}];
/**
 * GODEER Depo ve Stok Yönetim Sistemi (WMS) - CENG 409
 * Çoklu Cihaz / Çoklu Bilgisayar Canlı Senkronizasyon (Supabase Entegre)
 */
const SUPABASE_URL = 'https://eqoegtyftvuzvmsvjcmb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_KNPIG3Le3PHV2Yb4rhKRTw_i_gvsQXT';
const supabaseClient = window.supabase?.createClient ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

const DEFAULT_USERS = [
    { id: 1, ad: 'Mertcan Tuna', username: 'yonetici', sifre: '1234', rol: 'Depo Müdürü / Yönetici', alanlar: ['Tüm Sistem ve Yönetim', 'Personel Ekleme & Yetki Yönetimi', 'Mağaza & Fabrika İade Onay Masası'], rolTipi: 'yonetici' },
    { id: 2, ad: 'Ahmet Yılmaz', username: 'giris', sifre: '1234', rol: 'Stok Giriş Personeli', alanlar: ['Stok Girişi & Mal Kabul (Peron-A)', 'Genel Ürün Kataloğu Görüntüleme'], rolTipi: 'giris' },
    { id: 3, ad: 'Mehmet Demir', username: 'kontrol', sifre: '1234', rol: 'Stok Kontrol Personeli', alanlar: ['Raflar Arası Transfer', 'Fiziki Sayım & Raf Fark Düzeltme', 'Raf Sorgulama & Uyuşmazlık Kontrolü', 'Genel Ürün Kataloğu Görüntüleme'], rolTipi: 'kontrol' },
    { id: 4, ad: 'Selin Kaya', username: 'cikis', sifre: '1234', rol: 'Stok Çıkış Personeli', alanlar: ['Stok Çıkış & Sevkiyat Yükleme (Peron-B)', 'Genel Ürün Kataloğu Görüntüleme'], rolTipi: 'cikis' }
];

const DEFAULT_STATE = {
    version: '5.0',
    urunler: typeof INITIAL_PRODUCTS !== 'undefined' ? INITIAL_PRODUCTS : [],
    personeller: [...DEFAULT_USERS],
    girisHareketleri: [],
    cikisHareketleri: [],
    sayimHareketleri: [],
    transferHareketleri: [],
    onayTalepleri: [
        { id: 101, tip: 'MAGAZA_TALEBI', baslik: 'GODEER Cevahir AVM Acil Sevkiyat', urun: 'M-COAT-BLK-M - Şişme Mont - Siyah (M)', miktar: 10, tarih: 'Bugün 15:30', durum: 'BEKLEMEDE' },
        { id: 102, tip: 'FABRIKA_IADE', baslik: 'Fabrika Geri Çağırma (Dikiş Hatası)', urun: 'M-PNT-BEI-L - Chino Pantolon - Bej (L)', miktar: 5, tarih: 'Bugün 14:10', durum: 'BEKLEMEDE' }
    ]
};

function loadState() {
    try {
        const parsed = JSON.parse(localStorage.getItem('godeer_wms_state'));
        if (parsed?.version === '5.0') {
            if (!Array.isArray(parsed.personeller) || parsed.personeller.length === 0) parsed.personeller = [...DEFAULT_USERS];
            return parsed;
        }
    } catch {}
    localStorage.setItem('godeer_wms_state', JSON.stringify(DEFAULT_STATE));
    return DEFAULT_STATE;
}
const saveState = (s) => localStorage.setItem('godeer_wms_state', JSON.stringify(s));

let APP_STATE = loadState(), currentUser = null, currentActiveView = null, aktifKategoriFiltre = 'hepsi';
let isSyncing = false;

// Formatlama yardımcısı: Tarih ve Saat (GG.AA.YYYY SS:DD)
function formatTarihSaat(dateObj = new Date()) {
    const d = new Date(dateObj);
    const gun = String(d.getDate()).padStart(2, '0');
    const ay = String(d.getMonth() + 1).padStart(2, '0');
    const yil = d.getFullYear();
    const saat = String(d.getHours()).padStart(2, '0');
    const dakika = String(d.getMinutes()).padStart(2, '0');
    return `${gun}.${ay}.${yil} ${saat}:${dakika}`;
}

// ==========================================
// 2. ÇOKLU BİLGİSAYAR CANLI BULUT SENKRONİZASYONU
// ==========================================
async function syncFromSupabase(forceRender = false) {
    if (!supabaseClient || isSyncing) return;
    isSyncing = true;
    try {
        // 1. Ürünleri Çek
        const { data: dbUrunler, error: uErr } = await supabaseClient.from('urunler').select('*');
        if (!uErr && Array.isArray(dbUrunler) && dbUrunler.length > 0) {
            APP_STATE.urunler = dbUrunler;
        }

        // 2. Personelleri Çek (Silinen personelin diğer cihazlarda da listeden düşmesi için)
        const { data: dbPersoneller, error: pErr } = await supabaseClient.from('personeller').select('*');
        if (!pErr && Array.isArray(dbPersoneller) && dbPersoneller.length > 0) {
            APP_STATE.personeller = dbPersoneller.map(x => ({
                id: x.id,
                ad: x.ad,
                username: x.username,
                sifre: x.sifre,
                rol: x.rol,
                alanlar: Array.isArray(x.alanlar) ? x.alanlar : [],
                rolTipi: x.rol_tipi || 'ozel'
            }));
        }

        // 3. Stok Hareketlerini Çek (GİRİŞ, ÇIKIŞ, TRANSFER, SAYIM)
        const { data: dbHareketler, error: hErr } = await supabaseClient
            .from('stok_hareketleri')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100);

        if (!hErr && Array.isArray(dbHareketler)) {
            const urunMap = new Map(APP_STATE.urunler.map(u => [u.id, u]));
            const girisler = [];
            const cikislar = [];
            const sayimlar = [];
            const transferler = [];

            dbHareketler.forEach(h => {
                const u = urunMap.get(h.urun_id);
                const kod = u ? u.urun_kodu : `#${h.urun_id}`;
                const ad = u ? u.urun_adi : 'Ürün';
                const zaman = formatTarihSaat(h.created_at || new Date());

                if (h.islem_turu === 'GIRIS') {
                    girisler.push({
                        saat: zaman,
                        urunKodu: kod,
                        urunAdi: ad,
                        miktar: h.miktar,
                        raf: h.hedef_raf || '-',
                        tedarikci: h.kaynak_tedarikci || '-',
                        personel: h.personel || 'Sistem'
                    });
                } else if (h.islem_turu === 'CIKIS') {
                    cikislar.push({
                        saat: zaman,
                        urunKodu: kod,
                        urunAdi: ad,
                        miktar: h.miktar,
                        raf: h.hedef_raf || '-',
                        magaza: h.hedef_magaza || '-',
                        personel: h.personel || 'Sistem'
                    });
                } else if (h.islem_turu === 'SAYIM_DUZELTME') {
                    sayimlar.push({
                        tarih: zaman,
                        urun: ad,
                        eski: '-',
                        yeni: u ? u.mevcut_stok : '-',
                        fark: h.miktar,
                        gerekce: h.aciklama || 'Sayım Düzeltme',
                        personel: h.personel || 'Sistem'
                    });
                } else if (h.islem_turu === 'TRANSFER') {
                    transferler.push({
                        saat: zaman,
                        urun: ad,
                        kaynak: h.aciklama || '-',
                        hedef: h.hedef_raf || '-',
                        adet: h.miktar,
                        personel: h.personel || 'Sistem'
                    });
                }
            });

            if (girisler.length > 0) APP_STATE.girisHareketleri = girisler;
            if (cikislar.length > 0) APP_STATE.cikisHareketleri = cikislar;
            if (sayimlar.length > 0) APP_STATE.sayimHareketleri = sayimlar;
            if (transferler.length > 0) APP_STATE.transferHareketleri = transferler;
        }

        // 4. Onay Taleplerini Çek (Tüm cihazlarda geçmişin görünmesi için)
        const { data: dbTalepler, error: tErr } = await supabaseClient
            .from('onay_talepleri')
            .select('*')
            .order('created_at', { ascending: false });

        if (!tErr && Array.isArray(dbTalepler) && dbTalepler.length > 0) {
            APP_STATE.onayTalepleri = dbTalepler.map(t => ({
                id: t.id,
                tip: t.tip,
                baslik: t.baslik,
                urun: t.urun,
                miktar: t.miktar,
                durum: t.durum,
                tarih: formatTarihSaat(t.created_at || new Date()),
                islemTarihi: t.islem_tarihi ? formatTarihSaat(t.islem_tarihi) : null
            }));
        }

        saveState(APP_STATE);
        if (currentUser) refreshAllUI(forceRender);
    } catch (e) {
        console.warn('Canlı senkronizasyon hatası:', e);
    } finally {
        isSyncing = false;
    }
}

// Supabase Realtime ve Sekme Odaklanması Dinleyicileri
function setupRealtimeListeners() {
    if (!supabaseClient) return;
    try {
        supabaseClient.channel('schema-db-changes')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'personeller' }, () => syncFromSupabase(true))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'onay_talepleri' }, () => syncFromSupabase(true))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'urunler' }, () => syncFromSupabase(true))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'stok_hareketleri' }, () => syncFromSupabase(true))
            .subscribe();
    } catch (e) {
        console.warn('Realtime abonelik hatası:', e);
    }

    // Pencere/Sekme tekrar öne geldiğinde anında senkronize et
    window.addEventListener('focus', () => syncFromSupabase(true));
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) syncFromSupabase(true);
    });
}

// ==========================================
// 3. GİRİŞ / ÇIKIŞ VE NAVİGASYON
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    window.lucide?.createIcons();
    const saved = sessionStorage.getItem('godeer_active_user');
    if (saved) {
        try {
            const u = JSON.parse(saved);
            currentUser = APP_STATE.personeller.find(p => p.username === u.username) || u;
            startAppWithUser(currentUser);
        } catch { showLoginScreen(); }
    } else {
        showLoginScreen();
    }

    syncFromSupabase(true);
    setupRealtimeListeners();
    setInterval(() => {
        if (!document.hidden) syncFromSupabase(false);
    }, 4000);
});

function showLoginScreen() {
    document.getElementById('login-screen')?.classList.remove('hidden');
    document.getElementById('app-shell')?.classList.add('hidden');
    window.lucide?.createIcons();
}

function quickFillLogin(username, pass) {
    document.getElementById('login-username').value = username;
    document.getElementById('login-password').value = pass;
    handleLogin();
}

async function handleLogin(event) {
    if (event) event.preventDefault();
    const uInput = (document.getElementById('login-username')?.value || '').trim().toLowerCase();
    const pInput = (document.getElementById('login-password')?.value || '').trim();
    let user = APP_STATE.personeller.find(p => p.username.toLowerCase() === uInput && String(p.sifre) === pInput);

    if (!user && supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from('personeller')
                .select('*')
                .ilike('username', uInput)
                .eq('sifre', pInput)
                .limit(1);
            if (!error && data && data.length > 0) {
                const x = data[0];
                user = {
                    id: x.id,
                    ad: x.ad,
                    username: x.username,
                    sifre: x.sifre,
                    rol: x.rol,
                    alanlar: Array.isArray(x.alanlar) ? x.alanlar : [],
                    rolTipi: x.rol_tipi || 'ozel'
                };
                APP_STATE.personeller.push(user);
                saveState(APP_STATE);
            }
        } catch (e) {
            console.warn('Supabase login sorgu hatası:', e);
        }
    }

    if (!user) {
        showToast('HATA: Kullanıcı adı veya şifre hatalı!', 'error');
        return;
    }
    currentUser = user;
    sessionStorage.setItem('godeer_active_user', JSON.stringify(user));
    startAppWithUser(user);
    syncFromSupabase(true);
    showToast(`Giriş Yapıldı: ${user.ad}`, 'success');
}

function handleLogout() {
    currentUser = null;
    sessionStorage.removeItem('godeer_active_user');
    showLoginScreen();
}

function startAppWithUser(user) {
    document.getElementById('login-screen')?.classList.add('hidden');
    document.getElementById('app-shell')?.classList.remove('hidden');
    document.getElementById('header-user-name').textContent = user.ad;
    document.getElementById('header-user-role').textContent = user.rol;
    document.getElementById('header-user-avatar').textContent = user.ad.charAt(0);
    buildNavigation(user);
    refreshAllUI(false);
}

function buildNavigation(user) {
    const nav = document.getElementById('nav-role-switcher');
    let items = [];
    if (user.rolTipi === 'yonetici') {
        items = [
            { id: 'yonetici', label: 'Yönetim Paneli', icon: 'shield-check' },
            { id: 'giris', label: 'Stok Giriş', icon: 'package-plus' },
            { id: 'kontrol', label: 'Stok Kontrol', icon: 'clipboard-check' },
            { id: 'cikis', label: 'Stok Çıkış', icon: 'truck' }
        ];
    } else {
        if (user.rolTipi === 'giris' || user.alanlar.some(a => a.includes('Giriş'))) items.push({ id: 'giris', label: 'Stok Giriş', icon: 'package-plus' });
        if (user.rolTipi === 'kontrol' || user.alanlar.some(a => a.includes('Transfer') || a.includes('Sayım'))) items.push({ id: 'kontrol', label: 'Stok Kontrol', icon: 'clipboard-check' });
        if (user.rolTipi === 'cikis' || user.alanlar.some(a => a.includes('Çıkış'))) items.push({ id: 'cikis', label: 'Stok Çıkış', icon: 'truck' });
        if (user.alanlar.some(a => a.includes('Yönetim') || a.includes('Onay'))) items.push({ id: 'yonetici', label: 'Yönetim', icon: 'shield-check' });
        if (!items.length) items.push({ id: 'giris', label: 'Depo Görünümü', icon: 'package' });
    }
    nav.innerHTML = items.map(i => `<button onclick="setActiveView('${i.id}')" id="nav-btn-${i.id}" class="nav-view-btn px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition text-blue-200 hover:bg-white/10"><i data-lucide="${i.icon}" class="w-3.5 h-3.5"></i><span>${i.label}</span></button>`).join('');
    setActiveView(items[0].id);
}

function setActiveView(viewId) {
    currentActiveView = viewId;
    document.querySelectorAll('.role-view').forEach(v => v.classList.add('hidden'));
    document.getElementById(`view-${viewId}`)?.classList.remove('hidden');
    document.querySelectorAll('.nav-view-btn').forEach(b => b.classList.replace('bg-orange-500', 'text-blue-200'));
    const btn = document.getElementById(`nav-btn-${viewId}`);
    if (btn) { btn.classList.remove('text-blue-200'); btn.classList.add('bg-orange-500', 'text-white', 'shadow'); }
    if (viewId === 'yonetici') renderPersoneller();
    if (viewId === 'cikis') renderBekleyenCikislar();
    window.lucide?.createIcons();
}

function refreshAllUI(preserveSelections = false) {
    renderDropdowns(preserveSelections);
    const aramaVal = document.getElementById('katalog-arama-input')?.value || '';
    if (aramaVal.trim()) searchKatalog();
    else renderKatalog();
    renderGirisHareketleri();
    renderCikisHareketleri();
    renderSayimHareketleri();
    renderTransferHareketleri();
    renderRafHaritasi(document.getElementById('raf-filtre-input')?.value || '');
    renderOnayTalepleri();
    renderPersoneller();
    renderBekleyenCikislar();
    updateYoneticiKPI();
    if (preserveSelections) {
        updateCikisDetay();
        updateSayimMevcut();
    }
    window.lucide?.createIcons();
}

// ==========================================
// 4. DEPO OPERASYONLARI
// ==========================================
function updateGirisOneriRaf() {
    const u = APP_STATE.urunler.find(x => x.id == document.getElementById('giris-urun-select')?.value);
    document.getElementById('giris-oneri-raf').textContent = u ? u.raf_konumu : '--';
    document.getElementById('giris-hedef-raf').value = u ? u.raf_konumu : '';
}

async function handleMalKabul(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-mal-kabul-submit');
    if (btn && btn.disabled) return;

    const u = APP_STATE.urunler.find(x => x.id === parseInt(document.getElementById('giris-urun-select').value));
    const miktar = parseInt(document.getElementById('giris-miktar').value);
    const raf = (document.getElementById('giris-hedef-raf').value || (u ? u.raf_konumu : '')).trim().toUpperCase();
    const tedarikci = (document.getElementById('giris-kaynak-tedarikci')?.value || '').trim();

    if (!u || isNaN(miktar) || miktar <= 0) return showToast('HATA: Geçerli ürün ve miktar giriniz!', 'error');
    if (!tedarikci) return showToast('HATA: Malın nereden geldiği (Tedarikçi / Kaynak) boş bırakılamaz!', 'error');

    if (btn) btn.disabled = true;

    try {
        const tarihSaat = formatTarihSaat();
        const personelAd = currentUser ? `${currentUser.ad} (${currentUser.rol})` : 'Mal Kabul Personeli';

        u.mevcut_stok += miktar;
        u.raf_konumu = raf;
        APP_STATE.girisHareketleri.unshift({
            saat: tarihSaat,
            urunKodu: u.urun_kodu,
            urunAdi: u.urun_adi,
            miktar,
            raf,
            tedarikci,
            personel: personelAd
        });
        saveState(APP_STATE);
        refreshAllUI(false);

        if (supabaseClient) {
            await supabaseClient.from('urunler').update({ mevcut_stok: u.mevcut_stok, raf_konumu: raf }).eq('id', u.id);
            await supabaseClient.from('stok_hareketleri').insert([{
                urun_id: u.id,
                islem_turu: 'GIRIS',
                miktar: miktar,
                kaynak_tedarikci: tedarikci,
                hedef_raf: raf,
                personel: personelAd
            }]);
        }

        showToast(`+${miktar} adet ${u.urun_adi} (${tedarikci}) -> ${raf} rafına eklendi.`, 'success');
        e.target.reset();
        const rafGosterge = document.getElementById('giris-oneri-raf');
        if (rafGosterge) rafGosterge.textContent = '--';
    } catch (err) {
        showToast(`İşlem Hatası: ${err.message}`, 'error');
    } finally {
        if (btn) btn.disabled = false;
    }
}

function renderGirisHareketleri() {
    let toplam = 0;
    const el = document.getElementById('giris-hareket-tablo');
    if (!el) return;

    const arama = (document.getElementById('giris-log-arama')?.value || '').trim().toLowerCase();
    const tarihF = (document.getElementById('giris-log-tarih')?.value || '').trim().toLowerCase();
    const depoF = (document.getElementById('giris-log-depo')?.value || '').trim().toUpperCase();

    const filtered = APP_STATE.girisHareketleri.filter(h => {
        toplam += Number(h.miktar) || 0;
        const matchArama = !arama ||
            (h.urunAdi || '').toLowerCase().includes(arama) ||
            (h.urunKodu || '').toLowerCase().includes(arama) ||
            (h.tedarikci || '').toLowerCase().includes(arama);
        const matchTarih = !tarihF || (h.saat || '').toLowerCase().includes(tarihF);
        const matchDepo = !depoF || (h.raf || '').toUpperCase().startsWith(depoF);
        return matchArama && matchTarih && matchDepo;
    });

    const topEl = document.getElementById('bugun-giris-toplam');
    if (topEl) topEl.textContent = `${toplam} adet`;

    if (filtered.length === 0) {
        el.innerHTML = '<div class="p-4 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-slate-100">Filtreye uygun mal kabul kaydı bulunamadı.</div>';
        return;
    }

    el.innerHTML = filtered.map(h => `
        <div class="p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white transition flex flex-col gap-1.5 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                    <span class="font-mono font-bold text-godeer-blue bg-blue-100 px-2 py-0.5 rounded shrink-0">${h.raf}</span>
                    <span class="font-mono font-bold text-slate-700 truncate">${h.urunKodu}</span>
                </div>
                <span class="font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded shrink-0">+${h.miktar} ad.</span>
            </div>
            <div class="font-semibold text-slate-800">${h.urunAdi}</div>
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-slate-500 pt-1 border-t border-slate-200/70">
                <span><strong>Kaynak:</strong> ${h.tedarikci || 'Belirtilmedi'}</span>
                <span><strong>Personel:</strong> ${h.personel} &bull; <span class="font-mono">${h.saat}</span></span>
            </div>
        </div>
    `).join('');
}

function switchKontrolTab(tabId) {
    document.querySelectorAll('.kontrol-tab-content').forEach(el => el.classList.add('hidden'));
    document.querySelectorAll('.kontrol-tab-btn').forEach(b => b.className = 'kontrol-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-200 text-slate-700');
    document.getElementById(`kontrol-tab-${tabId}`)?.classList.remove('hidden');
    const btn = document.getElementById(`kontrol-tab-btn-${tabId}`);
    if (btn) btn.className = 'kontrol-tab-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 text-white';
}

function updateTransferMevcutRaf() {
    const u = APP_STATE.urunler.find(x => x.id == document.getElementById('transfer-urun-select')?.value);
    const el = document.getElementById('transfer-kaynak-raf');
    if (el) el.value = u ? `${u.raf_konumu} (${u.mevcut_stok} ad.)` : '';
}

// Madde 8: Çakışma Uyarısı ile Raf Transferi
async function handleRafTransfer(e) {
    e.preventDefault();
    const u = APP_STATE.urunler.find(x => x.id === parseInt(document.getElementById('transfer-urun-select').value));
    const adet = parseInt(document.getElementById('transfer-adet').value);
    const hedefRaf = document.getElementById('transfer-hedef-raf').value.trim().toUpperCase();

    if (!u || u.raf_konumu === hedefRaf) return showToast('HATA: Hedef raf kaynak raf ile aynı olamaz!', 'error');
    if (adet > u.mevcut_stok) return showToast('HATA: Mevcut stoktan fazla transfer edilemez!', 'error');

    // Hedef rafta halihazırda başka ürün var mı kontrol et
    const raftakiBaskaUrunler = APP_STATE.urunler.filter(x => x.id !== u.id && x.raf_konumu === hedefRaf && x.mevcut_stok > 0);
    if (raftakiBaskaUrunler.length > 0) {
        const mevcutUrun = raftakiBaskaUrunler[0];
        const onay = window.confirm(`DİKKAT: Bu rafta (${hedefRaf}) şu an [${mevcutUrun.urun_kodu} - ${mevcutUrun.urun_adi}] bulunuyor.\nYine de bu rafa taşımak/birleştirmek istiyor musunuz?`);
        if (!onay) return;
    }

    const personelAd = currentUser ? `${currentUser.ad} (${currentUser.rol})` : 'Stok Kontrol';
    const eski = u.raf_konumu;
    u.raf_konumu = hedefRaf;

    const zaman = formatTarihSaat();
    APP_STATE.transferHareketleri.unshift({
        saat: zaman,
        urun: u.urun_adi,
        kaynak: eski,
        hedef: hedefRaf,
        adet: adet,
        personel: personelAd
    });
    saveState(APP_STATE);
    refreshAllUI(false);

    if (supabaseClient) {
        await supabaseClient.from('urunler').update({ raf_konumu: hedefRaf }).eq('id', u.id);
        await supabaseClient.from('stok_hareketleri').insert([{
            urun_id: u.id,
            islem_turu: 'TRANSFER',
            miktar: adet,
            aciklama: eski,
            hedef_raf: hedefRaf,
            personel: personelAd
        }]);
    }

    showToast(`TRANSFER: ${u.urun_adi} (${eski} -> ${hedefRaf})`, 'success');
    e.target.reset();
}

function updateSayimMevcut() {
    const u = APP_STATE.urunler.find(x => x.id == document.getElementById('sayim-urun-select')?.value);
    const el = document.getElementById('sayim-sistem-stok');
    if (el) el.value = u ? `${u.mevcut_stok} adet` : '';
    calculateSayimFarki();
}

function calculateSayimFarki() {
    const u = APP_STATE.urunler.find(x => x.id == document.getElementById('sayim-urun-select')?.value);
    const val = document.getElementById('sayim-fiziki-adet')?.value;
    const badge = document.getElementById('sayim-fark-badge');
    if (!badge) return;
    if (!u || val === '') { badge.textContent = '0 adet'; return; }
    const fark = parseInt(val) - u.mevcut_stok;
    badge.textContent = fark === 0 ? 'Tam Uyumlu' : (fark > 0 ? `+${fark} Fazla` : `${fark} Eksik`);
}

// Madde 3: Fiziki Sayım / Fark Düzeltme Tarih ve Saat Bilgisi
async function handleSayimDuzeltme(e) {
    e.preventDefault();
    const u = APP_STATE.urunler.find(x => x.id === parseInt(document.getElementById('sayim-urun-select').value));
    const fiziki = parseInt(document.getElementById('sayim-fiziki-adet').value);
    const gerekce = document.getElementById('sayim-aciklama').value.trim();
    if (!u || isNaN(fiziki)) return;

    const personelAd = currentUser ? `${currentUser.ad} (${currentUser.rol})` : 'Sayım Personeli';
    const eski = u.mevcut_stok;
    const fark = fiziki - eski;
    u.mevcut_stok = fiziki;

    const zaman = formatTarihSaat();
    APP_STATE.sayimHareketleri.unshift({
        tarih: zaman,
        urun: u.urun_adi,
        eski,
        yeni: fiziki,
        fark,
        gerekce,
        personel: personelAd
    });
    saveState(APP_STATE);
    refreshAllUI(false);

    if (supabaseClient) {
        await supabaseClient.from('urunler').update({ mevcut_stok: fiziki }).eq('id', u.id);
        await supabaseClient.from('stok_hareketleri').insert([{
            urun_id: u.id,
            islem_turu: 'SAYIM_DUZELTME',
            miktar: fark,
            aciklama: gerekce,
            personel: personelAd
        }]);
    }

    showToast(`SAYIM GÜNCELLENDİ: ${eski} -> ${fiziki}`, 'info');
    e.target.reset();
}

function renderTransferHareketleri() {
    const el = document.getElementById('transfer-log-tablo');
    if (!el) return;
    const list = APP_STATE.transferHareketleri || [];
    if (list.length === 0) {
        el.innerHTML = '<tr><td colspan="5" class="p-3 text-center text-slate-400">Henüz transfer hareketi yok</td></tr>';
        return;
    }
    el.innerHTML = list.map(t => `<tr class="hover:bg-slate-50"><td class="p-2 font-mono text-[11px] text-slate-500">${t.saat}</td><td class="p-2 font-semibold">${t.urun}</td><td class="p-2 font-mono text-[11px]"><span class="text-slate-500">${t.kaynak}</span> &rarr; <strong class="text-amber-700">${t.hedef}</strong></td><td class="p-2 font-bold">${t.adet} ad.</td><td class="p-2 text-slate-600">${t.personel || '-'}</td></tr>`).join('');
}

function renderSayimHareketleri() {
    const el = document.getElementById('sayim-log-tablo');
    if (!el) return;
    el.innerHTML = APP_STATE.sayimHareketleri.map(s => `<tr class="hover:bg-slate-50"><td class="p-2 font-mono text-[11px] text-slate-500">${s.tarih}</td><td class="p-2 font-semibold">${s.urun}</td><td class="p-2">${s.eski} &rarr; <strong>${s.yeni}</strong></td><td class="p-2 font-bold ${s.fark < 0 ? 'text-rose-600' : 'text-blue-600'}">${s.fark > 0 ? '+' : ''}${s.fark}</td><td class="p-2 italic text-slate-500">${s.gerekce}</td><td class="p-2 text-slate-600">${s.personel || '-'}</td></tr>`).join('');
}

function renderRafHaritasi(filtre = '') {
    const el = document.getElementById('raf-kartlari-grid');
    if (!el) return;
    const list = APP_STATE.urunler.filter(u => u.raf_konumu.toLowerCase().includes(filtre.toLowerCase()) || u.urun_adi.toLowerCase().includes(filtre.toLowerCase()) || u.urun_kodu.toLowerCase().includes(filtre.toLowerCase())).slice(0, 80);
    el.innerHTML = list.map(u => `<div class="p-3 rounded-xl border bg-slate-50"><div class="flex justify-between text-xs mb-1"><span class="font-mono font-bold text-godeer-blue px-2 py-0.5 rounded bg-blue-100">${u.raf_konumu}</span><span class="font-semibold">${u.beden}</span></div><p class="font-mono text-[10px] text-slate-500">${u.urun_kodu}</p><h5 class="font-bold text-xs line-clamp-1">${u.urun_adi}</h5><div class="mt-2 flex justify-between text-xs pt-1 border-t"><span>Stok:</span><span class="font-bold ${u.mevcut_stok <= u.kritik_stok ? 'text-rose-600' : 'text-emerald-700'}">${u.mevcut_stok} ad.</span></div></div>`).join('');
}
const filterRafListesi = () => renderRafHaritasi(document.getElementById('raf-filtre-input').value);

function updateCikisDetay() {
    const u = APP_STATE.urunler.find(x => x.id == document.getElementById('cikis-urun-select')?.value);
    const rafEl = document.getElementById('cikis-raf-gosterge');
    const stokEl = document.getElementById('cikis-mevcut-stok');
    if (rafEl) rafEl.textContent = u ? u.raf_konumu : '--';
    if (stokEl) stokEl.textContent = u ? `${u.mevcut_stok} adet` : '--';
}

// Madde 4: Stok Çıkış Tarih ve Saat Bilgisi
async function handleStokCikis(e) {
    e.preventDefault();
    const u = APP_STATE.urunler.find(x => x.id === parseInt(document.getElementById('cikis-urun-select').value));
    const adet = parseInt(document.getElementById('cikis-adet').value);
    const magaza = document.getElementById('cikis-hedef-magaza').value;
    if (!u || adet <= 0 || adet > u.mevcut_stok) return showToast('HATA: Yetersiz stok veya geçersiz adet!', 'error');

    const personelAd = currentUser ? `${currentUser.ad} (${currentUser.rol})` : 'Sevkiyat Personeli';
    const zaman = formatTarihSaat();

    u.mevcut_stok -= adet;
    APP_STATE.cikisHareketleri.unshift({
        saat: zaman,
        urunKodu: u.urun_kodu,
        urunAdi: u.urun_adi,
        miktar: adet,
        raf: u.raf_konumu,
        magaza,
        personel: personelAd
    });
    saveState(APP_STATE);
    refreshAllUI(false);
    updateCikisDetay();

    if (supabaseClient) {
        await supabaseClient.from('urunler').update({ mevcut_stok: u.mevcut_stok }).eq('id', u.id);
        await supabaseClient.from('stok_hareketleri').insert([{
            urun_id: u.id,
            islem_turu: 'CIKIS',
            miktar: adet,
            hedef_magaza: magaza,
            hedef_raf: u.raf_konumu,
            personel: personelAd
        }]);
    }

    showToast(`SEVKİYAT: ${adet} adet ${magaza} için çıkış yapıldı.`, 'success');
    e.target.reset();
}

function renderCikisHareketleri() {
    let toplam = 0;
    const el = document.getElementById('cikis-hareket-tablo');
    if (!el) return;
    el.innerHTML = APP_STATE.cikisHareketleri.map(c => {
        toplam += Number(c.miktar) || 0;
        return `<tr class="hover:bg-slate-50"><td class="p-2.5 font-mono text-slate-500">${c.saat}</td><td class="p-2.5"><span class="font-mono font-bold block">${c.urunKodu}</span><span>${c.urunAdi}</span></td><td class="p-2.5 text-rose-600 font-bold">-${c.miktar}</td><td class="p-2.5 font-mono text-godeer-blue">${c.raf}</td><td class="p-2.5 font-medium">${c.magaza}</td><td class="p-2.5 text-slate-500">${c.personel}</td></tr>`;
    }).join('');
    const topEl = document.getElementById('bugun-cikis-toplam');
    if (topEl) topEl.textContent = `${toplam} adet`;
}

// Madde 6: Stok Çıkış Ekranında Bekleyen Onaylı Sevkiyatlar
function renderBekleyenCikislar() {
    const listEl = document.getElementById('cikis-bekleyen-listesi');
    const rozetEl = document.getElementById('cikis-bekleyen-rozet');
    if (!listEl) return;

    // Yöneticinin onayladığı ancak henüz çıkışı tamamlanmamış mağaza talepleri
    const bekleyenler = APP_STATE.onayTalepleri.filter(t => t.durum === 'ONAYLANDI' && t.tip === 'MAGAZA_TALEBI');

    if (rozetEl) {
        if (bekleyenler.length > 0) {
            rozetEl.textContent = `${bekleyenler.length} Bekleyen`;
            rozetEl.classList.remove('hidden');
        } else {
            rozetEl.classList.add('hidden');
        }
    }

    if (bekleyenler.length === 0) {
        listEl.innerHTML = '<div class="col-span-full p-3 text-center text-xs text-amber-800 italic bg-white/60 rounded-xl border border-amber-200/50">Şu an onaylanmış bekleyen sevkiyat emri bulunmuyor.</div>';
        return;
    }

    listEl.innerHTML = bekleyenler.map(t => `
        <div class="p-3 bg-white rounded-xl border border-amber-300 shadow-sm flex flex-col justify-between gap-2 text-xs">
            <div>
                <div class="flex items-center justify-between text-[10px] text-amber-800 font-bold mb-1">
                    <span>${t.baslik}</span>
                    <span class="bg-amber-100 px-1.5 py-0.5 rounded">${t.islemTarihi || t.tarih}</span>
                </div>
                <h5 class="font-bold text-slate-800">${t.urun}</h5>
                <p class="text-slate-600 mt-0.5">Sevk Adedi: <strong class="text-rose-600 font-black">${t.miktar} Adet</strong></p>
            </div>
            <button onclick="tamamlaBekleyenCikis(${t.id})" class="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 px-2 rounded-lg text-xs shadow flex items-center justify-center gap-1">
                <i data-lucide="check" class="w-3.5 h-3.5"></i> Çıkışı Tamamla & Stoktan Düş
            </button>
        </div>
    `).join('');
    window.lucide?.createIcons();
}

async function tamamlaBekleyenCikis(talepId) {
    const t = APP_STATE.onayTalepleri.find(x => x.id === talepId);
    if (!t) return;

    // Ürünü bul
    const u = APP_STATE.urunler.find(x => t.urun.includes(x.urun_kodu) || t.urun.includes(x.urun_adi));
    if (u) {
        if (u.mevcut_stok < t.miktar) {
            return showToast(`HATA: Depoda yeterli stok yok! Mevcut: ${u.mevcut_stok}, İstenen: ${t.miktar}`, 'error');
        }
        u.mevcut_stok -= t.miktar;
        if (supabaseClient) {
            await supabaseClient.from('urunler').update({ mevcut_stok: u.mevcut_stok }).eq('id', u.id);
        }
    }

    t.durum = 'TAMAMLANDI';
    const zaman = formatTarihSaat();
    t.islemTarihi = `${zaman} (Sevkiyat Yapıldı)`;

    const personelAd = currentUser ? `${currentUser.ad} (${currentUser.rol})` : 'Stok Çıkış';
    APP_STATE.cikisHareketleri.unshift({
        saat: zaman,
        urunKodu: u ? u.urun_kodu : t.urun,
        urunAdi: u ? u.urun_adi : t.urun,
        miktar: t.miktar,
        raf: u ? u.raf_konumu : 'Depo',
        magaza: t.baslik,
        personel: personelAd
    });

    saveState(APP_STATE);
    refreshAllUI(false);

    if (supabaseClient) {
        await supabaseClient.from('onay_talepleri').update({ durum: 'TAMAMLANDI', islem_tarihi: new Date().toISOString() }).eq('id', talepId);
        if (u) {
            await supabaseClient.from('stok_hareketleri').insert([{
                urun_id: u.id,
                islem_turu: 'CIKIS',
                miktar: t.miktar,
                hedef_magaza: t.baslik,
                hedef_raf: u.raf_konumu,
                personel: personelAd
            }]);
        }
    }

    showToast(`Onaylı Sevkiyat Tamamlandı: ${t.urun} (${t.miktar} ad.)`, 'success');
}

function updateYoneticiKPI() {
    const kritik = APP_STATE.urunler.filter(u => u.mevcut_stok <= u.kritik_stok);
    const kCesit = document.getElementById('kpi-toplam-cesit');
    const kStok = document.getElementById('kpi-toplam-stok');
    const kKritik = document.getElementById('kpi-kritik-stok');
    const kOnay = document.getElementById('kpi-bekleyen-onay');
    const kTablo = document.getElementById('kritik-stok-tablo');

    if (kCesit) kCesit.textContent = APP_STATE.urunler.length;
    if (kStok) kStok.textContent = APP_STATE.urunler.reduce((a, u) => a + u.mevcut_stok, 0).toLocaleString('tr-TR');
    if (kKritik) kKritik.textContent = kritik.length;
    if (kOnay) kOnay.textContent = APP_STATE.onayTalepleri.filter(t => t.durum === 'BEKLEMEDE' && t.tip !== 'FABRIKA_TALEBI').length;
    if (kTablo) {
        kTablo.innerHTML = kritik.slice(0, 15).map(u =>
            `<tr class="hover:bg-rose-50/50">
                <td class="p-2 font-mono font-bold text-slate-700">${u.urun_kodu}</td>
                <td class="p-2 font-semibold text-slate-800">${u.urun_adi}</td>
                <td class="p-2 font-black text-rose-600">${u.mevcut_stok} ad.</td>
                <td class="p-2 font-mono text-blue-700">${u.raf_konumu}</td>
                <td class="p-2">
                    <button onclick="tetikleSiparis('${u.urun_kodu}')" class="bg-rose-600 hover:bg-rose-700 text-white px-2 py-1 rounded text-[10px] font-semibold">Tedarik İste</button>
                </td>
            </tr>`
        ).join('');
    }
}

// Madde 1 ve 5: Onay Masası ve Fabrika Talepleri
function renderOnayTalepleri() {
    const container = document.getElementById('onay-talepleri-listesi');
    if (container) {
        // Madde 5: Fabrika talepleri onay masasında görünmez, doğrudan tedarik geçmişinde görünür!
        const bekleyenler = APP_STATE.onayTalepleri.filter(t => t.durum === 'BEKLEMEDE' && t.tip !== 'FABRIKA_TALEBI');

        if (bekleyenler.length === 0) {
            container.innerHTML = '<p class="text-xs text-slate-400 italic py-3 text-center">Bekleyen mağaza sevkiyat veya fabrika iade onayı bulunmuyor.</p>';
        } else {
            container.innerHTML = bekleyenler.map(t => `
                <div class="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white flex flex-col md:flex-row md:items-center justify-between gap-2 transition">
                    <div>
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded ${t.tip === 'MAGAZA_TALEBI' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'}">
                            ${t.tip === 'MAGAZA_TALEBI' ? 'Mağaza Sevkiyatı' : 'Fabrika İadesi'}
                        </span>
                        <h5 class="font-bold text-xs text-slate-800 mt-1">${t.baslik}</h5>
                        <p class="text-[11px] text-slate-600">${t.urun} &bull; <strong class="text-slate-800">${t.miktar} Adet</strong> &bull; <span class="text-slate-400 font-mono">${t.tarih}</span></p>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button onclick="onaylaTalep(${t.id})" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1">
                            <i data-lucide="check" class="w-3.5 h-3.5"></i> Onayla
                        </button>
                        <button onclick="reddetTalep(${t.id})" class="bg-rose-100 hover:bg-rose-200 text-rose-700 text-xs px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1">
                            <i data-lucide="x" class="w-3.5 h-3.5"></i> Reddet
                        </button>
                    </div>
                </div>
            `).join('');
        }
    }

    const gecmisEl = document.getElementById('onay-gecmis-listesi');
    if (gecmisEl) {
        // Fabrika talepleri + sonuçlanan işlemler geçmişte listelenir
        const gecmis = APP_STATE.onayTalepleri.filter(t => t.durum !== 'BEKLEMEDE' || t.tip === 'FABRIKA_TALEBI');
        if (gecmis.length === 0) {
            gecmisEl.innerHTML = '<p class="text-[11px] text-slate-400 italic py-2">Henüz sonuçlanan veya gönderilen bir tedarik işlemi yok.</p>';
        } else {
            gecmisEl.innerHTML = gecmis.map(t => {
                let badgeClass = 'bg-slate-100 text-slate-700';
                let durumText = t.durum;
                if (t.tip === 'FABRIKA_TALEBI') {
                    badgeClass = 'bg-indigo-100 text-indigo-800';
                    durumText = 'FABRİKAYA İLETİLDİ';
                } else if (t.durum === 'ONAYLANDI') {
                    badgeClass = 'bg-emerald-100 text-emerald-700';
                    durumText = 'ONAYLANDI';
                } else if (t.durum === 'REDDEDILDI') {
                    badgeClass = 'bg-rose-100 text-rose-700';
                    durumText = 'REDDEDİLDİ';
                } else if (t.durum === 'TAMAMLANDI') {
                    badgeClass = 'bg-teal-100 text-teal-800';
                    durumText = 'SEVK EDİLDİ';
                }

                return `
                    <div class="p-2 rounded-lg border border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
                        <div class="truncate">
                            <span class="font-semibold text-slate-700">${t.urun}</span>
                            <span class="text-slate-500 font-bold"> (${t.miktar} ad.)</span>
                            <span class="text-slate-400 ml-1 font-mono">&bull; ${t.islemTarihi || t.tarih}</span>
                        </div>
                        <span class="shrink-0 font-bold text-[10px] px-2 py-0.5 rounded ${badgeClass}">
                            ${durumText}
                        </span>
                    </div>
                `;
            }).join('');
        }
    }
    window.lucide?.createIcons();
}

async function onaylaTalep(id) {
    const talep = APP_STATE.onayTalepleri.find(t => t.id === id);
    if (talep) {
        const zaman = formatTarihSaat();
        talep.durum = 'ONAYLANDI';
        talep.islemTarihi = `${zaman} (Onaylandı)`;
        saveState(APP_STATE);
        refreshAllUI(false);

        if (supabaseClient) {
            await supabaseClient.from('onay_talepleri').update({
                durum: 'ONAYLANDI',
                islem_tarihi: new Date().toISOString()
            }).eq('id', id);
        }
        showToast(`ONAYLANDI: "${talep.baslik}" onaylandı, Stok Çıkış ekranına sevk emri iletildi.`, 'success');
    }
}

async function reddetTalep(id) {
    const talep = APP_STATE.onayTalepleri.find(t => t.id === id);
    if (talep) {
        const zaman = formatTarihSaat();
        talep.durum = 'REDDEDILDI';
        talep.islemTarihi = `${zaman} (Reddedildi)`;
        saveState(APP_STATE);
        refreshAllUI(false);

        if (supabaseClient) {
            await supabaseClient.from('onay_talepleri').update({
                durum: 'REDDEDILDI',
                islem_tarihi: new Date().toISOString()
            }).eq('id', id);
        }
        showToast(`REDDEDİLDİ: "${talep.baslik}" talebi iptal edildi.`, 'info');
    }
}

// Madde 7: Tüm Ürünlerde Tedarik İste Butonu
function tetikleSiparis(kod) {
    const u = APP_STATE.urunler.find(x => x.urun_kodu === kod);
    const inputUrun = document.getElementById('tedarik-urun-bilgi');
    const inputMiktar = document.getElementById('tedarik-miktar');
    const inputNot = document.getElementById('tedarik-not');
    if (inputUrun) inputUrun.value = u ? `${u.urun_kodu} - ${u.urun_adi}` : (kod || '');
    if (inputMiktar) inputMiktar.value = 50;
    if (inputNot) inputNot.value = 'Fabrika Tedarik Talebi';
    document.getElementById('modal-tedarik')?.classList.remove('hidden');
}

function closeTedarikModal() {
    document.getElementById('modal-tedarik')?.classList.add('hidden');
}

// Madde 5: Fabrikadan Talep Edilen Ürünler (FABRIKA_TALEBI)
async function handleTedarikGonder(event) {
    event.preventDefault();
    const urunBilgi = document.getElementById('tedarik-urun-bilgi').value.trim();
    const miktar = parseInt(document.getElementById('tedarik-miktar').value);
    const not = document.getElementById('tedarik-not').value.trim() || 'Fabrika Tedarik Talebi';
    if (!urunBilgi || isNaN(miktar) || miktar < 1) return;

    const zaman = formatTarihSaat();
    const yeniTalep = {
        id: Date.now(),
        tip: 'FABRIKA_TALEBI',
        baslik: `Fabrika Tedarik: ${not}`,
        urun: urunBilgi,
        miktar: miktar,
        tarih: zaman,
        islemTarihi: zaman,
        durum: 'ILETILDI'
    };

    APP_STATE.onayTalepleri.unshift(yeniTalep);
    saveState(APP_STATE);
    refreshAllUI(false);
    closeTedarikModal();

    if (supabaseClient) {
        try {
            const { data, error } = await supabaseClient.from('onay_talepleri').insert([{
                tip: 'FABRIKA_TALEBI',
                baslik: yeniTalep.baslik,
                urun: yeniTalep.urun,
                miktar: yeniTalep.miktar,
                durum: 'ILETILDI',
                islem_tarihi: new Date().toISOString()
            }]).select();

            if (!error && data && data.length > 0) {
                yeniTalep.id = data[0].id;
                saveState(APP_STATE);
            }
        } catch (e) {
            console.warn('Tedarik supabase kayıt hatası:', e);
        }
    }

    showToast(`Fabrika tedarik talebi oluşturuldu ve geçmişe kaydedildi: ${urunBilgi} (${miktar} ad.)`, 'success');
}

// Madde 2: Personel Listesi ve Silme Senkronizasyonu
function renderPersoneller() {
    const tbody = document.getElementById('personel-tablo');
    if (!tbody) return;
    tbody.innerHTML = APP_STATE.personeller.map(p => {
        const alanListesi = Array.isArray(p.alanlar) ? p.alanlar.join(', ') : (p.alanlar || '');
        return `
        <tr class="hover:bg-slate-50 border-b border-slate-100">
            <td class="p-2.5 font-bold text-slate-800">
                <div class="flex items-center gap-2">
                    <div class="w-6 h-6 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-bold">${p.ad.charAt(0).toUpperCase()}</div>
                    ${p.ad}
                </div>
            </td>
            <td class="p-2.5 font-mono font-bold text-godeer-blue">${p.username}</td>
            <td class="p-2.5 font-mono text-slate-600 bg-slate-50 px-2 py-1 rounded inline-block my-1.5">
                ${p.sifre}
            </td>
            <td class="p-2.5 font-semibold text-slate-700">${p.rol}</td>
            <td class="p-2.5 text-slate-500 max-w-xs truncate" title="${alanListesi}">
                ${alanListesi}
            </td>
            <td class="p-2.5 text-right space-x-2">
                <button onclick="openEditUserModal(${p.id})" class="text-indigo-600 hover:text-indigo-800 font-bold text-xs">Düzenle</button>
                ${p.username !== 'yonetici' ? `<button onclick="silPersonel(${p.id})" class="text-rose-500 hover:text-rose-700 font-bold text-xs">Sil</button>` : ''}
            </td>
        </tr>
    `;
    }).join('');
}

function openYeniPersonelModal() {
    const form = document.querySelector('#modal-personel form');
    if (form) form.reset();
    document.getElementById('modal-personel')?.classList.remove('hidden');
}

function closeYeniPersonelModal() {
    document.getElementById('modal-personel')?.classList.add('hidden');
    const chk = document.getElementById('chk-diger');
    if (chk) chk.checked = false;
    document.getElementById('diger-alan-input-wrap')?.classList.add('hidden');
    const digerInput = document.getElementById('yeni-per-diger-alan');
    if (digerInput) digerInput.value = '';
}

function toggleDigerAlan() {
    const chk = document.getElementById('chk-diger');
    const wrap = document.getElementById('diger-alan-input-wrap');
    if (chk?.checked) wrap?.classList.remove('hidden');
    else wrap?.classList.add('hidden');
}

async function handleYeniPersonel(event) {
    event.preventDefault();
    const ad = document.getElementById('yeni-per-ad').value.trim();
    const username = document.getElementById('yeni-per-username').value.trim().toLowerCase();
    const sifre = document.getElementById('yeni-per-sifre').value.trim();
    const rol = document.getElementById('yeni-per-rol').value.trim();

    const alanlar = [];
    document.querySelectorAll('input[name="alan-chk"]:checked').forEach(cb => {
        alanlar.push(cb.value);
    });

    if (document.getElementById('chk-diger')?.checked) {
        const digerMetin = document.getElementById('yeni-per-diger-alan')?.value.trim();
        if (digerMetin) alanlar.push(`Özel Alan: ${digerMetin}`);
    }

    if (alanlar.length === 0) {
        showToast('HATA: Lütfen personelin sorumlu olduğu en az 1 alan seçiniz!', 'error');
        return;
    }

    if (APP_STATE.personeller.some(p => p.username.toLowerCase() === username)) {
        showToast('HATA: Bu kullanıcı adı zaten kullanılıyor!', 'error');
        return;
    }

    let rolTipi = 'ozel';
    if (rol.toLowerCase().includes('giriş') || alanlar.some(a => a.includes('Stok Girişi') || a.includes('Giriş'))) rolTipi = 'giris';
    else if (rol.toLowerCase().includes('kontrol') || rol.toLowerCase().includes('sayım')) rolTipi = 'kontrol';
    else if (rol.toLowerCase().includes('çıkış') || rol.toLowerCase().includes('sevkiyat')) rolTipi = 'cikis';
    else if (rol.toLowerCase().includes('yönetici') || rol.toLowerCase().includes('müdür')) rolTipi = 'yonetici';

    const yeniId = Date.now();
    const yeniPersonel = { id: yeniId, ad, username, sifre, rol, alanlar, rolTipi };
    APP_STATE.personeller.push(yeniPersonel);
    saveState(APP_STATE);

    renderPersoneller();
    refreshAllUI(false);
    closeYeniPersonelModal();

    if (supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from('personeller')
                .insert([{ ad, username, sifre, rol, alanlar, rol_tipi: rolTipi }])
                .select();
            if (!error && data && data.length > 0) {
                const idx = APP_STATE.personeller.findIndex(p => p.id === yeniId);
                if (idx !== -1) {
                    APP_STATE.personeller[idx].id = data[0].id;
                    saveState(APP_STATE);
                }
            } else if (error) {
                showToast(`Bulut Kayıt Hatası (Supabase): ${error.message}`, 'error');
            }
        } catch (e) {
            showToast(`Bulut Bağlantı Hatası: ${e.message || e}`, 'error');
        }
    }

    showToast(`Personel Tanımlandı: ${ad} (Kullanıcı: ${username})`, 'success');
}

// Madde 2: Personel Silme - Hem Veritabanından hem Lokalden Silinir
async function silPersonel(id) {
    const onay = window.confirm('Bu personeli silmek istediğinize emin misiniz?');
    if (!onay) return;

    APP_STATE.personeller = APP_STATE.personeller.filter(p => p.id !== id);
    saveState(APP_STATE);
    renderPersoneller();
    refreshAllUI(false);

    if (supabaseClient) {
        try {
            const { error } = await supabaseClient.from('personeller').delete().eq('id', id);
            if (error) {
                console.warn('Supabase personel silme hatası:', error.message);
                showToast(`Silme Hatası: ${error.message}`, 'error');
            } else {
                await syncFromSupabase(true);
            }
        } catch (e) {
            console.warn('Supabase bağlantı hatası:', e);
        }
    }
    showToast('Personel kaydı silindi ve diğer cihazlardan da kaldırıldı.', 'info');
}

// Madde 9: Genişletilmiş Personel Düzenleme (Ad, Soyad, Şifre, Rol ve İş Tanımı)
function openEditUserModal(id) {
    const user = APP_STATE.personeller.find(p => p.id === id);
    if (!user) return;
    document.getElementById('edit-user-id').value = user.id;
    document.getElementById('edit-user-ad').value = user.ad;
    document.getElementById('edit-user-username').value = user.username;
    document.getElementById('edit-user-sifre').value = user.sifre;
    const rolInput = document.getElementById('edit-user-rol');
    if (rolInput) rolInput.value = user.rol;
    const rolTipiSelect = document.getElementById('edit-user-rol-tipi');
    if (rolTipiSelect) rolTipiSelect.value = user.rolTipi || 'ozel';

    document.getElementById('modal-edit-user')?.classList.remove('hidden');
}

function closeEditUserModal() {
    document.getElementById('modal-edit-user')?.classList.add('hidden');
}

async function handleSaveEditUser(event) {
    event.preventDefault();
    const id = parseInt(document.getElementById('edit-user-id').value);
    const newAd = document.getElementById('edit-user-ad').value.trim();
    const newUsername = document.getElementById('edit-user-username').value.trim().toLowerCase();
    const newSifre = document.getElementById('edit-user-sifre').value.trim();
    const newRol = document.getElementById('edit-user-rol').value.trim();
    const newRolTipi = document.getElementById('edit-user-rol-tipi').value;

    const user = APP_STATE.personeller.find(p => p.id === id);
    if (!user) return;

    user.ad = newAd;
    user.username = newUsername;
    user.sifre = newSifre;
    user.rol = newRol;
    user.rolTipi = newRolTipi;

    saveState(APP_STATE);
    renderPersoneller();
    refreshAllUI(false);
    closeEditUserModal();

    if (supabaseClient) {
        try {
            const { error } = await supabaseClient
                .from('personeller')
                .update({
                    ad: newAd,
                    username: newUsername,
                    sifre: newSifre,
                    rol: newRol,
                    rol_tipi: newRolTipi
                })
                .eq('id', id);
            if (error) {
                showToast(`Supabase Güncelleme Hatası: ${error.message}`, 'error');
            } else {
                await syncFromSupabase(true);
            }
        } catch (e) {
            console.warn('Personel güncelleme hatası:', e);
        }
    }

    showToast(`${user.ad} için yetki ve görev bilgileri güncellendi!`, 'success');
}

// ==========================================
// 8. GENEL ÜRÜN KATALOĞU (TÜM ROLLER İÇİN)
// ==========================================
function renderDropdowns(preserve = false) {
    const selects = [
        document.getElementById('giris-urun-select'),
        document.getElementById('transfer-urun-select'),
        document.getElementById('sayim-urun-select'),
        document.getElementById('cikis-urun-select')
    ];

    const options = '<option value="">-- Ürün Seçiniz --</option>' + APP_STATE.urunler.map(u => `
        <option value="${u.id}">${u.urun_kodu} - ${u.urun_adi} [Stok: ${u.mevcut_stok}]</option>
    `).join('');

    selects.forEach(sel => {
        if (!sel) return;
        const prevVal = preserve ? sel.value : '';
        sel.innerHTML = options;
        if (preserve && prevVal) sel.value = prevVal;
    });
}

function renderKatalog(list = APP_STATE.urunler) {
    const tbody = document.getElementById('katalog-tablo-body');
    if (!tbody) return;
    let filtered = [...list].sort((a, b) => a.id - b.id);
    if (aktifKategoriFiltre !== 'hepsi') {
        filtered = filtered.filter(u => u.kategori === aktifKategoriFiltre);
    }

    const sadeceKritik = document.getElementById('katalog-kritik-filtre')?.checked;
    if (sadeceKritik) {
        filtered = filtered.filter(u => u.mevcut_stok <= (u.kritik_stok ?? 0));
    }

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" class="p-8 text-center">
                    <div class="inline-flex flex-col items-center gap-1.5 text-rose-600 bg-rose-50 border border-rose-200 px-5 py-3 rounded-2xl">
                        <span class="font-bold text-sm">⚠️ Ürün bulunamadı</span>
                        <span class="text-xs text-slate-500">Aradığınız ürün adı veya kodu ile eşleşen bir kayıt depo kataloğunda yer almıyor.</span>
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    const isYonetici = currentUser?.rolTipi === 'yonetici';

    tbody.innerHTML = filtered.map(u => {
        const minStok = u.kritik_stok ?? 0;
        let durumBadge = '<span class="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">Yeterli</span>';
        if (u.mevcut_stok === 0) {
            durumBadge = '<span class="bg-rose-600 text-white px-2 py-0.5 rounded font-bold">Tükendi</span>';
        } else if (u.mevcut_stok <= minStok) {
            durumBadge = '<span class="bg-rose-600 text-white px-2.5 py-0.5 rounded-full font-bold animate-pulse shadow-sm">Kritik Stok</span>';
        } else if (u.mevcut_stok <= minStok * 1.5) {
            durumBadge = '<span class="bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-bold">Azalıyor</span>';
        }

        const minStokCell = isYonetici
            ? `<div class="flex items-center gap-1">
                    <input type="number" id="min-stok-input-${u.id}" min="0" value="${minStok}" class="w-14 text-xs font-bold text-center border border-slate-300 rounded-lg px-1.5 py-1 bg-white outline-none focus:ring-2 focus:ring-indigo-500">
                    <button onclick="updateMinStok(${u.id})" title="Min. Stok Kaydet" class="bg-indigo-600 hover:bg-indigo-700 text-white px-2 py-1 rounded-lg text-[10px] font-bold">Kaydet</button>
               </div>`
            : `<span class="font-bold text-slate-600">${minStok}</span>`;

        // Madde 7: Her ürün için Tedarik İste butonu
        return `
            <tr class="hover:bg-slate-50 border-b border-slate-100 ${u.mevcut_stok <= minStok ? 'bg-rose-50/30' : ''}">
                <td class="p-3 font-mono font-bold text-godeer-blue">${u.urun_kodu}</td>
                <td class="p-3 font-semibold text-slate-600">${u.kategori}</td>
                <td class="p-3 font-bold text-slate-800">${u.urun_adi}</td>
                <td class="p-3 text-slate-600 font-bold">${u.beden}</td>
                <td class="p-3 font-mono font-bold text-orange-600">${u.raf_konumu}</td>
                <td class="p-3 font-black text-sm text-slate-900">${u.mevcut_stok}</td>
                <td class="p-3">${minStokCell}</td>
                <td class="p-3">${durumBadge}</td>
                <td class="p-3">
                    <button onclick="tetikleSiparis('${u.urun_kodu}')" class="bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 rounded-lg text-xs font-semibold shadow-sm transition">
                        Tedarik İste
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

async function updateMinStok(urunId) {
    if (currentUser?.rolTipi !== 'yonetici') {
        return showToast('YETKİ HATASI: Minimum stok seviyesini sadece Depo Müdürü / Yönetici değiştirebilir!', 'error');
    }
    const input = document.getElementById(`min-stok-input-${urunId}`);
    if (!input) return;
    const yeniMin = parseInt(input.value);
    if (isNaN(yeniMin) || yeniMin < 0) {
        return showToast('HATA: Minimum stok seviyesi negatif (-) olamaz!', 'error');
    }

    const u = APP_STATE.urunler.find(x => x.id === urunId);
    if (!u) return;

    u.kritik_stok = yeniMin;
    saveState(APP_STATE);
    refreshAllUI(false);

    if (supabaseClient) {
        try {
            const { error } = await supabaseClient
                .from('urunler')
                .update({ kritik_stok: yeniMin })
                .eq('id', urunId);
            if (error) console.warn('Min stok Supabase güncelleme hatası:', error.message);
        } catch (e) {}
    }

    showToast(`${u.urun_adi} için minimum stok seviyesi ${yeniMin} olarak güncellendi.`, 'success');
}

function filterKatalog(kategori) {
    aktifKategoriFiltre = kategori;
    document.querySelectorAll('.kat-btn').forEach(b => {
        b.classList.remove('bg-white', 'shadow-sm', 'text-slate-800');
        b.classList.add('text-slate-600');
    });
    if (event?.target) {
        event.target.classList.add('bg-white', 'shadow-sm', 'text-slate-800');
        event.target.classList.remove('text-slate-600');
    }
    renderKatalog();
}

function searchKatalog() {
    const q = document.getElementById('katalog-arama-input').value.toLowerCase();
    const filtered = APP_STATE.urunler.filter(u =>
        u.urun_adi.toLowerCase().includes(q) ||
        u.urun_kodu.toLowerCase().includes(q) ||
        u.raf_konumu.toLowerCase().includes(q) ||
        u.kategori.toLowerCase().includes(q)
    );
    renderKatalog(filtered);
}

// ==========================================
// 9. BİLDİRİM / TOAST MESAJLARI
// ==========================================
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');

    let bg = 'bg-slate-900 text-white border border-slate-700';
    let icon = 'info';
    if (type === 'error') {
        bg = 'bg-rose-600 text-white font-bold shadow-lg';
        icon = 'alert-triangle';
    } else if (type === 'success') {
        bg = 'bg-emerald-600 text-white font-semibold shadow-lg';
        icon = 'check-circle';
    } else if (type === 'warning') {
        bg = 'bg-amber-600 text-white font-semibold shadow-lg';
        icon = 'alert-octagon';
    }

    toast.className = `${bg} p-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs transition-all duration-300 transform translate-y-2 pointer-events-auto`;
    toast.innerHTML = `<i data-lucide="${icon}" class="w-4 h-4 shrink-0"></i> <span>${message}</span>`;

    container.appendChild(toast);
    window.lucide?.createIcons();

    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}
