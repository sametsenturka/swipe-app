# Veritabanı trigger standartları

swipe'ın Postgres veritabanında (Neon, `swipe`) trigger ne zaman, nasıl yazılır; şu an hangileri var ve neden. Kod: `V20__triggers.sql`. Testler: `TriggersTest`.

**Temel ilke: iş kuralını servis uygular, veritabanı onu bozdurmaz.** Trigger'lar yalnızca reddeder, denetler veya kaydeder. Para hareket ettirmez, siparişi ilerletmez, bildirim göndermez. Bunları yapan kod Java'dadır ve okuyan herkes orada görür.

## Ne zaman trigger?

Sırayla sor, ilk "evet"te dur:

| Soru | Araç |
| --- | --- |
| Kural tek satırın içinde mi? (`balance >= 0`, izinli değerler) | `check`, `not null` |
| Teklik veya başka tabloya bağ mı? | `unique`, kısmi `unique index`, `foreign key` |
| Eklenirken boş kalan bir değer mi? (`now()`) | `default` |
| Yalnızca tek bir servis metodunun işi mi, yan etkisi var mı? | Java servisi, aynı transaction içinde |
| Zamanla mı oluyor? (eski kayıtları silmek, otomatik iptal) | Zamanlanmış iş |
| Eski değerle yenisini karşılaştırmak veya birden çok satıra bakmak gerekiyor **ve** kural elle çalıştırılan SQL dahil her yoldan geçerli olmalı mı? | **Trigger** |

## Standartlar

| No | Kural |
| --- | --- |
| TR1 | **Adlar.** Trigger: `<tablo>_<kural>_trg`. Fonksiyon: `tf_<kural>`. Hata mesajında trigger'ın adı `constraint` alanında gelir. |
| TR2 | **Yalnızca reddet, denetle, kaydet.** Trigger başka bir iş tablosunu değiştirmez. Aynı satırda bir alanı değiştirmesine ancak güvenlik gerektirdiğinde izin var (bugün tek örnek: `token_version`). |
| TR3 | **`set search_path from current`** her fonksiyonda zorunlu. `security definer` kullanılmaz. |
| TR4 | **Dar tetikle.** `update of <sütun>` ve `when (old.x is distinct from new.x)` yaz; ilgisiz güncellemeler fonksiyonu hiç çağırmasın. |
| TR5 | **Zamanı doğru seç.** Reddeden veya satırı düzelten: `before`. Kaydeden: `after`. Birkaç satırın toplamına bakan: `constraint trigger ... deferrable initially deferred`, yani commit anında. |
| TR6 | **Ucuz olsun.** Satır başına en fazla birkaç indeksli okuma. Tablo taraması, döngüyle sorgu, ağ çağrısı, `pg_sleep` yok. |
| TR7 | **Hata kodu.** Geçmişi değiştirme `restrict_violation` (23001), diğerleri `check_violation` (23514). Mesajda kişisel veri olmaz. |
| TR8 | **Kullanıcıya mesajı servis verir.** Servis aynı kuralı önce kendisi kontrol eder ve 409/422 döner. Trigger'a takılmak kodda hata demektir: 500 döner, transaction geri alınır. |
| TR9 | **Trigger zinciri yok.** Bir trigger başka bir trigger'ı tetikleyecek yazma yapmaz. İstisna: `audit_log`'a ekleme. Aynı olaya bağlı trigger'lar ada göre alfabetik çalışır; sıraya güvenme. |
| TR10 | **Yalnızca Flyway ile.** Neon SQL editöründe trigger oluşturulmaz, değiştirilmez, `disable trigger` yapılmaz. Uygulanmış migration değiştirilmez; yenisi yazılır. |
| TR11 | **Test.** Her trigger için: reddettiği, izin verdiği, hesap silinirken (`on delete cascade / set null`) ne olduğu. |
| TR12 | **Eklemeden önce canlı veriyi salt okuma sorgusuyla denetle.** Kurala uymayan eski satır varsa önce o çözülür. |

`TriggersTest.namesAndSearchPathFollowTheStandard`, TR1 ve TR3'ü ileride eklenecek trigger'lar için de denetler.

## Var olan trigger'lar

| Kural | Tablolar | Neyi önler |
| --- | --- | --- |
| **Geçmişe yalnızca eklenir** `_history_trg`, `_history_all_trg` (`truncate`) | `ledger_entries`, `transfers`, `fx_trades`, `order_events`, `admin_actions`, `audit_log` | Para, sipariş ve yönetici geçmişinin sonradan değiştirilmesi veya silinmesi |
| **Defter tutar** `_adds_up_trg` (commit anında) | `accounts`, `ledger_entries` | Defter kaydı olmadan bakiye değişmesi; önceki kayıttan devam etmeyen defter kaydı |
| **Durum yalnızca var olan adımları atar** `_status_steps_trg` | `service_orders`, `invest_orders`, `role_applications` | Teslim edilmiş siparişin yeniden açılması, iptal edilmiş emrin gerçekleşmesi, kararın geri alınması |
| **Yetki değişikliği yazılır** `_audit_trg`, `_audit_new_trg` | `users.role`, `stores.owner_id`, `market_sellers.owner_id` | SQL ile verilen rolün veya mağaza sahibinin iz bırakmaması. `admin_actions` yalnızca paneldeki işlemleri tutar |
| **Yeni şifre eski oturumları kapatır** `_password_ends_sessions_trg` | `users` | Şifre SQL ile değiştirilince eski oturumların açık kalması |

Sipariş adımları: `placed` → `accepted`, `rejected`, `cancelled`, `delivered` (yalnızca eski ve örnek siparişler) · `accepted` → `ready`, `rejected` · `ready` → `picked_up`, `delivered` (gel-al) · `picked_up` → `delivered`, `undelivered`. Kimin, hangi siparişte bu adımı atabileceğine servis karar verir.

### Kimin ne değiştirdiğine bakmak

```sql
select created_at, table_name, row_id, column_name, old_value, new_value, client
from audit_log order by id desc limit 50;
```

`client` bağlantının kendi bildirdiği addır (uygulama, `psql`, Neon editörü). İpucu verir, kanıt değildir.

## Yeni bir sipariş durumu veya adımı eklemek

Durumun `check` kuralıyla birlikte, aynı migration'da:

```sql
drop trigger service_orders_status_steps_trg on service_orders;
create trigger service_orders_status_steps_trg before update of status on service_orders
  for each row when (old.status is distinct from new.status)
  execute function tf_status_steps( /* eski adımların hepsi */ 'placed>expired');
```

## Geçmişte planlı düzeltme

Önce ters kayıt eklemeyi düşün. Satırı değiştirmek gerçekten şartsa, izin yalnızca o transaction için açılır:

```sql
begin;
select set_config('swipe.edit_history', 'on', true);  -- true: commit ile biter
-- düzeltme
commit;
```

Bunu yalnızca örnek hesap üreten `SamplePerson` (kayıtları geçmişe tarihler) ve testler kullanır. Defter denetimi bu izinle kapanmaz.

## Sınırlar

- Uygulama, tabloların sahibi olan rolle bağlanıyor; o rol trigger'ı kapatabilir. Bu trigger'lar hatalara karşıdır, veritabanı şifresini ele geçiren birine karşı değil. Çözümü, uygulamaya sahibi olmadığı tablolarda çalışan ayrı bir rol vermek.
- Bir hesap (`users`, `accounts`) veya sipariş silinirse geçmişi de silinir. Hesap silme böyle çalışıyor, trigger buna karışmaz.

## Bilerek trigger yazılmayan yerler

| Yer | Neden |
| --- | --- |
| Bakiyeyi defter kaydından hesaplamak | `Ledger.post` satırı kilitleyip ikisini birden yazıyor. Trigger da yazsa para iki yerden hareket eder. Yalnızca denetleniyor |
| `order_events` kaydını otomatik eklemek | Kimin, neden yaptığını servis biliyor; trigger eklerse her adım iki kez yazılır |
| `updated_at` | Yalnızca `app_state`'te var ve tek bir sorgu yazıyor |
| `app_state.rev` yalnızca artar | Upsert'in `where` koşulu zaten sağlıyor |
| Mağaza sahibi satıcı mı, kurye kurye mi | İki tabloya bakan yarış durumunu trigger tek başına çözmez; servis satır kilidiyle çözüyor (`Roles.hold`) |
| Kurye ataması, teslim kodu, otomatik iptal | Akışın kendisi, hâlâ değişiyor; servis ve zamanlanmış iş |
| `idempotency_keys` temizliği | Zamanla ilgili; istek sırasında kod yapıyor |

`check` ile çözülecekler (trigger değil, henüz eklenmedi): `accounts.balance >= 0`, `positions.qty >= 0`, `service_orders.refunded <= total`.
