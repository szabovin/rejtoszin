// 16 szó / témakör, szabadon bővíthető.
const t = (name, s) => ({ name, words: s.split(",") });
export const TOPICS = [
  t("Állatok","Zsiráf,Pingvin,Sün,Delfin,Bagoly,Teve,Mókus,Krokodil,Kenguru,Polip,Elefánt,Denevér,Csiga,Medve,Flamingó,Róka"),
  t("Ételek","Lecsó,Palacsinta,Rántott hús,Gulyás,Pizza,Túrós csusza,Lángos,Sushi,Töltött káposzta,Hamburger,Mákos guba,Rakott krumpli,Halászlé,Gofri,Főzelék,Somlói"),
  t("Helyek","Strand,Könyvtár,Reptér,Uszoda,Mozi,Piac,Állatkert,Kórház,Vasútállomás,Múzeum,Játszótér,Pékség,Kemping,Iskola,Vidámpark,Templom"),
  t("Foglalkozások","Tűzoltó,Pék,Fogorvos,Pilóta,Bűvész,Kertész,Tanár,Űrhajós,Postás,Fodrász,Szakács,Bíró,Búvár,Fotós,Ceremóniamester,Állatorvos"),
  t("Sportok","Foci,Úszás,Sakk,Síelés,Vívás,Kosárlabda,Tenisz,Evezés,Judo,Bowling,Lovaglás,Görkorcsolya,Falmászás,Asztalitenisz,Kézilabda,Íjászat"),
  t("Tárgyak otthon","Porszívó,Vasaló,Párna,Távirányító,Fogkefe,Kulcs,Tükör,Létra,Gyertya,Olló,Ébresztőóra,Esernyő,Hűtő,Szőnyeg,Kenyérpirító,Bőrönd"),
  t("Esküvő","Torta,Csokor,Gyűrű,Fátyol,Vőfély,Nyitótánc,Meghívó,Anyakönyvvezető,Tanú,Menyecske,Konfetti,Pezsgő,Fotófal,Ültetési rend,Nászút,Zenekar"),
  t("Járművek","Villamos,Traktor,Vitorlás,Helikopter,Roller,Tengeralattjáró,Hőlégballon,Mentőautó,Metró,Szánkó,Kamion,Tandem,Komp,Rakéta,Lovaskocsi,Sikló"),
  t("Ünnepek és események","Karácsony,Húsvét,Farsang,Szülinap,Ballagás,Szilveszter,Mikulás,Halloween,Névnap,Anyák napja,Majális,Lagzi,Évnyitó,Szüret,Pünkösd,Gyereknap"),
  t("Természet","Vulkán,Vízesés,Barlang,Szivárvány,Sivatag,Gleccser,Mocsár,Erdő,Villám,Sziget,Hóvihar,Forrás,Kanyon,Korallzátony,Rét,Köd"),
  t("Hangszerek","Zongora,Hegedű,Dob,Furulya,Gitár,Harmonika,Trombita,Hárfa,Cimbalom,Szaxofon,Triangulum,Duda,Cselló,Orgona,Xilofon,Ukulele"),
  t("Meselények","Sárkány,Tündér,Boszorkány,Törpe,Óriás,Egyszarvú,Sellő,Varázsló,Manó,Szellem,Főnix,Troll,Griff,Vámpír,Kísértetlovag,Táltos paripa")
];

// Gyerek mód: 6 éves kortól ismert szavak.
export const KIDS_TOPICS = [
  t("Állatok","Kutya,Cica,Ló,Tehén,Malac,Nyuszi,Oroszlán,Elefánt,Zsiráf,Majom,Medve,Béka,Hal,Kacsa,Teknős,Pillangó"),
  t("Ételek","Pizza,Palacsinta,Fagyi,Spagetti,Leves,Csoki,Torta,Virsli,Sajt,Kenyér,Joghurt,Sültkrumpli,Gofri,Keksz,Tojás,Méz"),
  t("Gyümölcsök és zöldségek","Alma,Banán,Eper,Dinnye,Szőlő,Körte,Cseresznye,Narancs,Répa,Uborka,Paradicsom,Kukorica,Borsó,Krumpli,Paprika,Szilva"),
  t("Játékok","Labda,Baba,Kisautó,Lego,Plüssmaci,Hinta,Csúszda,Homokozó,Bicikli,Roller,Kirakó,Lufi,Ugrálókötél,Sárkányeregetés,Bújócska,Fogócska"),
  t("Otthon","Ágy,Asztal,Szék,Tévé,Hűtő,Fürdőkád,Fogkefe,Párna,Takaró,Tükör,Lámpa,Ajtó,Ablak,Kanál,Pohár,Óra"),
  t("Iskola és óvoda","Ceruza,Radír,Olló,Ragasztó,Könyv,Füzet,Iskolatáska,Tábla,Kréta,Festék,Gyurma,Tornazsák,Uzsonna,Csengő,Tanító néni,Vonalzó"),
  t("Járművek","Autó,Busz,Vonat,Repülő,Hajó,Villamos,Traktor,Helikopter,Motor,Bicikli,Mentőautó,Tűzoltóautó,Rendőrautó,Rakéta,Kamion,Metró"),
  t("Mesealakok","Sárkány,Tündér,Boszorkány,Törpe,Óriás,Egyszarvú,Sellő,Varázsló,Királylány,Királyfi,Kalóz,Szellem,Manó,Robot,Farkas,Király"),
  t("Helyek","Játszótér,Iskola,Óvoda,Állatkert,Strand,Bolt,Mozi,Cukrászda,Erdő,Kórház,Uszoda,Cirkusz,Vidámpark,Könyvtár,Reptér,Tanya"),
  t("Ruhák","Sapka,Sál,Kesztyű,Zokni,Cipő,Csizma,Papucs,Póló,Pulóver,Nadrág,Szoknya,Kabát,Pizsama,Fürdőruha,Szemüveg,Öv")
];
