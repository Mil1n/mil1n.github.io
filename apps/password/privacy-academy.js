/* Fictional, local Security Academy. No credentials, storage, or network. */
const L=(ru,en,uk)=>[ru,en,uk];
const labels={
  title:L('Академия безопасности','Security Academy','Академія безпеки'),
  intro:L('Практикуйтесь на вымышленных ситуациях: распознавайте подозрительные запросы, защищайте пароли и способы восстановления доступа.','Practice with fictional situations: spot suspicious requests, protect passwords and account recovery methods.','Практикуйтеся на вигаданих ситуаціях: розпізнавайте підозрілі запити, захищайте паролі та способи відновлення доступу.'),
  privacy:L('Учебный режим. Не вводите реальные пароли, коды или данные аккаунтов. Ответы остаются только в памяти этой страницы и очищаются при её перезагрузке или сбросе.','Learning mode. Do not enter real passwords, codes or account data. Answers stay only in this page’s memory and clear on reload or reset.','Навчальний режим. Не вводьте справжні паролі, коди чи дані акаунтів. Відповіді залишаються лише в пам’яті цієї сторінки та очищуються при перезавантаженні або скиданні.'),
  category:L('Категория','Category','Категорія'),
  difficulty:L('Сложность','Difficulty','Складність'),
  all:L('Все темы','All topics','Усі теми'),
  any:L('Все уровни','All levels','Усі рівні'),
  scams:L('Подозрительные запросы','Suspicious requests','Підозрілі запити'),
  passwords:L('Надёжные пароли','Strong passwords','Надійні паролі'),
  access:L('MFA, passkeys и восстановление','MFA, passkeys and recovery','MFA, passkeys і відновлення'),
  basic:L('Основы','Basics','Основи'),
  intermediate:L('Практика','Practice','Практика'),
  advanced:L('Сложные ситуации','Advanced scenarios','Складні ситуації'),
  start:L('Начать тест','Start quiz','Почати тест'),
  available:L('Доступно вопросов','Questions available','Доступно запитань'),
  setup:L('Настройка теста','Quiz setup','Налаштування тесту'),
  choose:L('Выберите один лучший ответ.','Choose the single best answer.','Оберіть одну найкращу відповідь.'),
  question:L('Вопрос','Question','Запитання'),
  correct:L('Верно','Correct','Правильно'),
  incorrect:L('Не совсем так','Not quite','Не зовсім так'),
  correctAnswer:L('Лучший ответ','Best answer','Найкраща відповідь'),
  selected:L('Ваш выбор','Your choice','Ваш вибір'),
  next:L('Следующий вопрос','Next question','Наступне запитання'),
  finish:L('Посмотреть результат','View result','Переглянути результат'),
  restart:L('Начать заново','Restart quiz','Почати знову'),
  reset:L('Сбросить прогресс','Reset progress','Скинути прогрес'),
  change:L('Выбрать темы','Choose topics','Обрати теми'),
  result:L('Тест завершён','Quiz complete','Тест завершено'),
  score:L('Правильных ответов','Correct answers','Правильних відповідей'),
  answered:L('Отвечено','Answered','Відповіли'),
  review:L('Разобрать ошибки','Review mistakes','Розібрати помилки'),
  retry:L('Повторить ошибки','Retry mistakes','Повторити помилки'),
  perfect:L('Все ответы верны! Продолжайте применять безопасные привычки.','All answers correct! Keep practicing safe habits.','Усі відповіді правильні! Продовжуйте застосовувати безпечні звички.'),
  disclaimer:L('Это результат обучения, а не проверка безопасности ваших реальных аккаунтов.','This is a learning result, not a security audit of your real accounts.','Це результат навчання, а не перевірка безпеки ваших справжніх акаунтів.'),
  noQuestions:L('Нет вопросов для выбранных фильтров.','No questions match these filters.','Немає запитань для вибраних фільтрів.'),
};
const question=(id,category,difficulty,prompt,options,correct,explanation)=>({id,category,difficulty,prompt,options,correct,explanation});
export const ACADEMY_QUESTIONS=Object.freeze([
  question('scam-urgent','scams','basic',
    L('Пришло неожиданное сообщение о блокировке аккаунта. Оно предлагает срочно перейти на support.portal.example. Ваши действия?',
      'An unexpected message says your account is being locked and urges you to visit support.portal.example. What should you do?',
      'Надійшло несподіване повідомлення про блокування акаунта. Воно пропонує терміново перейти на support.portal.example. Що робити?'),
    [
      L('Сразу открыть ссылку, пока не закончился срок.','Open the link immediately before time runs out.','Одразу відкрити посилання, поки не минув строк.'),
      L('Не открывать ссылку; самостоятельно проверить уведомления в привычном приложении или по сохранённому адресу.','Do not open the link; independently check alerts in the familiar app or at your saved address.','Не відкривати посилання; самостійно перевірити сповіщення у звичному застосунку чи за збереженою адресою.'),
      L('Переслать сообщение другу, чтобы он открыл ссылку.','Forward the message to a friend to open the link.','Переслати повідомлення другові, щоб він відкрив посилання.'),
    ],1,
    L('Срочность и неожиданный адрес — повод остановиться. Проверка через независимый привычный канал не требует открывать ссылку из сообщения.',
      'Urgency and an unexpected address are reasons to pause. Checking through an independent, familiar channel avoids the message’s link.',
      'Терміновість і несподівана адреса — привід зупинитися. Перевірка через незалежний звичний канал не потребує відкриття посилання з повідомлення.')),
  question('scam-domain','scams','intermediate',
    L('Вы обычно заходите на portal.example. В сообщении указан похожий адрес portal.example.verify.example. Как проверить, что страница настоящая?',
      'You normally visit portal.example. A message shows the similar address portal.example.verify.example. How should you verify the page?',
      'Ви зазвичай заходите на portal.example. У повідомленні вказано схожу адресу portal.example.verify.example. Як перевірити, що сторінка справжня?'),
    [
      L('Ориентироваться только на знакомую часть адреса.','Trust the familiar part of the address alone.','Орієнтуватися лише на знайому частину адреси.'),
      L('Доверять странице, если есть значок замка.','Trust the page if it shows a padlock.','Довіряти сторінці, якщо є значок замка.'),
      L('Открыть сохранённый portal.example самостоятельно; похожий адрес и замок не доказывают подлинность.','Open your saved portal.example independently; a similar address and a padlock do not prove authenticity.','Самостійно відкрити збережений portal.example; схожа адреса й замок не доводять справжність.'),
    ],2,
    L('Знакомые слова в адресе и HTTPS не гарантируют, что это нужный сервис. Оба адреса здесь вымышлены; в реальности используйте проверенный источник.',
      'Familiar words in a domain and HTTPS do not guarantee it is the intended service. Both addresses here are fictional; use a trusted source in real life.',
      'Знайомі слова в адресі та HTTPS не гарантують, що це потрібний сервіс. Обидві адреси тут вигадані; у житті користуйтеся перевіреним джерелом.')),
  question('scam-qr','scams','intermediate',
    L('На общественном стенде появился незнакомый QR-код, который якобы нужен для входа в аккаунт. Что безопаснее?',
      'An unfamiliar QR code appears on a public noticeboard, supposedly required to sign in. What is safest?',
      'На громадському стенді з’явився незнайомий QR-код, нібито потрібний для входу в акаунт. Що безпечніше?'),
    [
      L('Не использовать его для входа; открыть официальный сервис привычным способом и уточнить назначение у ответственных лиц.','Do not use it to sign in; open the official service normally and verify its purpose with the responsible people.','Не використовувати його для входу; відкрити офіційний сервіс звичним способом і уточнити призначення у відповідальних осіб.'),
      L('Сканировать и считать код безопасным, если страница выглядит современно.','Scan it and assume it is safe if the page looks modern.','Сканувати й вважати код безпечним, якщо сторінка виглядає сучасно.'),
      L('Ввести данные, если код расположен на печатной наклейке.','Enter details if the QR code is on a printed sticker.','Ввести дані, якщо код розташований на друкованій наліпці.'),
    ],0,
    L('QR-код скрывает адрес до открытия, а внешний вид наклейки сам по себе ничего не подтверждает. Независимая проверка снижает риск.',
      'A QR code hides the destination until opened, and a printed sticker does not establish trust. Independent verification reduces risk.',
      'QR-код приховує адресу до відкриття, а вигляд наліпки сам собою нічого не підтверджує. Незалежна перевірка зменшує ризик.')),
  question('scam-code','scams','basic',
    L('Неожиданный звонок от человека, представившегося поддержкой. Он просит назвать код подтверждения. Что делать?',
      'An unexpected caller claims to be support and asks for a verification code. What should you do?',
      'Несподіваний дзвінок від людини, яка представилася підтримкою. Вона просить назвати код підтвердження. Що робити?'),
    [
      L('Назвать код, если звонящий знает ваше имя.','Share the code if the caller knows your name.','Назвати код, якщо той, хто телефонує, знає ваше ім’я.'),
      L('Назвать только половину кода.','Share only half of the code.','Назвати лише половину коду.'),
      L('Не называть код, завершить звонок и при необходимости связаться с поддержкой через известный официальный канал.','Do not share the code; end the call and contact support through a known official channel if necessary.','Не називати код, завершити дзвінок і за потреби звернутися до підтримки через відомий офіційний канал.'),
    ],2,
    L('Одноразовые коды подтверждают действия в вашем аккаунте. Не передавайте их неожиданным собеседникам, даже если они знают некоторые ваши данные.',
      'One-time codes authorize actions on your account. Do not share them with unexpected callers, even if they know some of your information.',
      'Одноразові коди підтверджують дії у вашому акаунті. Не передавайте їх несподіваним співрозмовникам, навіть якщо вони знають деякі ваші дані.')),
  question('scam-payment','scams','advanced',
    L('Обычно поставщик использует одни реквизиты. В новом неожиданном письме сообщается об их изменении перед оплатой. Что сделать?',
      'A supplier normally uses the same payment details. An unexpected new email says they changed just before payment. What should you do?',
      'Зазвичай постачальник використовує одні реквізити. У новому несподіваному листі повідомляється про їх зміну перед оплатою. Що зробити?'),
    [
      L('Оплатить по новым реквизитам, если письмо похоже на обычное.','Pay the new details if the email looks familiar.','Оплатити за новими реквізитами, якщо лист схожий на звичайний.'),
      L('Приостановить платёж и подтвердить изменение через заранее известный контакт или согласованную процедуру.','Pause payment and verify the change through a previously known contact or agreed procedure.','Призупинити платіж і підтвердити зміну через заздалегідь відомий контакт або погоджену процедуру.'),
      L('Считать ответ на это же письмо независимым подтверждением.','Treat a reply to the same email as independent verification.','Вважати відповідь на цей самий лист незалежним підтвердженням.'),
    ],1,
    L('Даже знакомая переписка может быть скомпрометирована. Подтверждение через независимый, заранее известный канал важно перед изменением платёжных данных.',
      'Even a familiar email thread can be compromised. Independent verification through a previously known channel matters before changing payment details.',
      'Навіть знайоме листування може бути скомпрометоване. Незалежне підтвердження через заздалегідь відомий канал важливе перед зміною платіжних даних.')),

  question('pass-unique','passwords','basic',
    L('У вас есть длинный случайный пароль для одного аккаунта. Как лучше защитить второй аккаунт?',
      'You have a long random password for one account. How should you protect a second account?',
      'У вас є довгий випадковий пароль для одного акаунта. Як краще захистити другий акаунт?'),
    [
      L('Создать отдельный случайный пароль и хранить его в доверенном менеджере паролей.','Create a separate random password and store it in a trusted password manager.','Створити окремий випадковий пароль і зберігати його у довіреному менеджері паролів.'),
      L('Повторить первый пароль: он уже длинный.','Reuse the first password because it is long.','Повторити перший пароль: він уже довгий.'),
      L('Добавить к первому паролю название второго сервиса.','Append the second service’s name to the first password.','Додати до першого пароля назву другого сервісу.'),
    ],0,
    L('Уникальность защищает от повторного использования украденных данных на других сайтах. Даже очень длинный пароль не следует повторять.',
      'Uniqueness reduces credential-reuse risk across sites. Even a very long password should not be reused.',
      'Унікальність зменшує ризик повторного використання викрадених даних на інших сайтах. Навіть дуже довгий пароль не слід повторювати.')),
  question('pass-random','passwords','intermediate',
    L('Какой подход обычно создаёт более надёжный пароль для нового аккаунта?',
      'Which approach generally creates a stronger password for a new account?',
      'Який підхід зазвичай створює надійніший пароль для нового акаунта?'),
    [
      L('Короткое знакомое слово с предсказуемой заменой букв.','A short familiar word with predictable letter substitutions.','Коротке знайоме слово з передбачуваною заміною літер.'),
      L('Имя и дата, дополненные несколькими символами.','A name and date with a few extra symbols.','Ім’я й дата, доповнені кількома символами.'),
      L('Длинная случайно сгенерированная уникальная последовательность или случайная фраза, если сервис её допускает.','A long randomly generated unique string or random-word passphrase, if the service allows it.','Довга випадково згенерована унікальна послідовність або випадкова фраза, якщо сервіс її дозволяє.'),
    ],2,
    L('Длина и непредсказуемость важнее декоративных замен в знакомых словах. Используйте случайную генерацию и не копируйте учебные примеры в реальные аккаунты.',
      'Length and unpredictability matter more than decorative substitutions in familiar words. Use random generation and never copy training examples into real accounts.',
      'Довжина й непередбачуваність важливіші за декоративні заміни у знайомих словах. Використовуйте випадкову генерацію й не копіюйте навчальні приклади у справжні акаунти.')),
  question('pass-master','passwords','basic',
    L('Вы устанавливаете менеджер паролей. Каким должен быть его главный пароль?',
      'You are setting up a password manager. What should its master password be?',
      'Ви налаштовуєте менеджер паролів. Яким має бути його головний пароль?'),
    [
      L('Тем же, что у электронной почты, чтобы не забыть.','The same as your email password so you remember it.','Таким самим, як пароль електронної пошти, щоб не забути.'),
      L('Уникальным, длинным и непредсказуемым; продумайте безопасное восстановление и включите дополнительную защиту, если доступна.','Unique, long and unpredictable; plan secure recovery and enable extra protection if available.','Унікальним, довгим і непередбачуваним; продумайте безпечне відновлення й увімкніть додатковий захист, якщо доступний.'),
      L('Коротким, потому что менеджер уже шифрует данные.','Short, because the manager already encrypts data.','Коротким, бо менеджер уже шифрує дані.'),
    ],1,
    L('Главный пароль защищает доступ к хранилищу. Используйте уникальную сильную фразу и разберитесь с механизмом восстановления до того, как он понадобится.',
      'The master password protects access to the vault. Use a unique strong passphrase and understand recovery before you need it.',
      'Головний пароль захищає доступ до сховища. Використовуйте унікальну надійну фразу й розберіться з відновленням до того, як воно знадобиться.')),
  question('pass-breach','passwords','advanced',
    L('Через проверенный канал стало известно, что пароль одного аккаунта мог попасть в утечку. Ранее он использовался и в другом аккаунте. Что делать?',
      'A trusted notification says one account’s password may have leaked. You reused it on another account. What should you do?',
      'Через перевірений канал стало відомо, що пароль одного акаунта міг потрапити у витік. Раніше його використовували й у іншому акаунті. Що робити?'),
    [
      L('Сменить его во всех затронутых аккаунтах на разные пароли, проверить активные сеансы и включить MFA, где возможно.','Change it on every affected account to distinct passwords, review active sessions and enable MFA where possible.','Змінити його в усіх зачеплених акаунтах на різні паролі, перевірити активні сеанси й увімкнути MFA, де можливо.'),
      L('Сменить только пароль на сервисе, о котором сообщили.','Change only the password at the service named in the notification.','Змінити лише пароль сервісу, про який повідомили.'),
      L('Добавить одинаковый символ ко всем старым паролям.','Add the same character to all the old passwords.','Додати однаковий символ до всіх старих паролів.'),
    ],0,
    L('Повторяющийся пароль может дать доступ к нескольким аккаунтам. Отдельные новые пароли, проверка сеансов и MFA уменьшают риск дальнейшего доступа.',
      'A reused password can expose multiple accounts. Distinct new passwords, session review and MFA reduce further access risk.',
      'Повторюваний пароль може відкрити доступ до кількох акаунтів. Окремі нові паролі, перевірка сеансів і MFA зменшують ризик подальшого доступу.')),
  question('pass-shared','passwords','intermediate',
    L('Нужно войти в аккаунт на чужом общем компьютере. Что лучше?',
      'You need to sign in on someone else’s shared computer. What is better?',
      'Потрібно увійти в акаунт на чужому спільному комп’ютері. Що краще?'),
    [
      L('Сохранить пароль в браузере для удобства.','Save the password in the browser for convenience.','Зберегти пароль у браузері для зручності.'),
      L('Считать режим приватного просмотра полной защитой от чужого компьютера.','Treat private browsing as complete protection from someone else’s computer.','Вважати приватний перегляд повним захистом від чужого комп’ютера.'),
      L('По возможности использовать собственное доверенное устройство; если вход необходим, не сохранять данные и завершить сеанс.','Prefer your own trusted device; if sign-in is necessary, do not save credentials and sign out afterward.','За можливості використати власний довірений пристрій; якщо вхід необхідний, не зберігати дані й завершити сеанс.'),
    ],2,
    L('Чужое устройство может хранить или перехватывать данные, а приватный режим не делает его доверенным. Собственное устройство предпочтительнее.',
      'Someone else’s device may store or capture data, and private mode does not make it trusted. Your own device is preferable.',
      'Чужий пристрій може зберігати або перехоплювати дані, а приватний режим не робить його довіреним. Власний пристрій кращий.')),

  question('access-passkey','access','intermediate',
    L('Сервис предлагает passkey вместо обычного пароля. Какое утверждение наиболее точное?',
      'A service offers a passkey instead of a regular password. Which statement is most accurate?',
      'Сервіс пропонує passkey замість звичайного пароля. Яке твердження найточніше?'),
    [
      L('Passkey гарантированно защищает аккаунт от всех угроз.','A passkey guarantees protection against every threat.','Passkey гарантовано захищає акаунт від усіх загроз.'),
      L('Passkey криптографически связан с сервисом и устойчив к поддельным сайтам; устройство и восстановление всё равно нужно защищать.','A passkey is cryptographically bound to its service and resists fake websites; the device and recovery still need protection.','Passkey криптографічно пов’язаний із сервісом і стійкий до підроблених сайтів; пристрій і відновлення все одно треба захищати.'),
      L('Passkey нужно периодически отправлять поддержке для проверки.','A passkey should periodically be sent to support for verification.','Passkey потрібно періодично надсилати підтримці для перевірки.'),
    ],1,
    L('Passkeys используют криптографические ключи вместо повторно вводимого секрета и привязаны к сервису. Они повышают устойчивость к фишингу, но не отменяют защиту устройств и восстановления.',
      'Passkeys use cryptographic keys instead of a repeatedly entered secret and are bound to a service. They improve phishing resistance but do not replace device and recovery security.',
      'Passkeys використовують криптографічні ключі замість повторно введеного секрету й прив’язані до сервісу. Вони підвищують стійкість до фішингу, але не скасовують захист пристроїв і відновлення.')),
  question('access-push','access','basic',
    L('На телефон приходят запросы подтверждения входа, хотя вы не пытаетесь войти. Что делать?',
      'Your phone receives sign-in approval requests although you are not signing in. What should you do?',
      'На телефон надходять запити підтвердження входу, хоча ви не намагаєтеся увійти. Що робити?'),
    [
      L('Одобрить один запрос, чтобы уведомления прекратились.','Approve one request to stop the notifications.','Підтвердити один запит, щоб сповіщення припинилися.'),
      L('Отключить MFA и ничего больше не проверять.','Disable MFA and do not investigate further.','Вимкнути MFA й нічого більше не перевіряти.'),
      L('Отклонить неожиданные запросы, проверить активность аккаунта через привычный канал и при необходимости сменить пароль.','Reject unexpected requests, review account activity through a familiar channel and change the password if needed.','Відхилити несподівані запити, перевірити активність акаунта через звичний канал і за потреби змінити пароль.'),
    ],2,
    L('Запросы MFA должны соответствовать вашим действиям. Не подтверждайте их ради прекращения уведомлений; проверьте аккаунт и доступы независимо.',
      'MFA prompts should correspond to your own actions. Do not approve them just to stop notifications; independently review the account and access.',
      'Запити MFA мають відповідати вашим діям. Не підтверджуйте їх лише заради припинення сповіщень; незалежно перевірте акаунт і доступи.')),
  question('access-recovery-code','access','basic',
    L('После включения MFA сервис выдал резервные коды. Как лучше их хранить?',
      'After enabling MFA, the service provides recovery codes. How should you store them?',
      'Після увімкнення MFA сервіс видав резервні коди. Як краще їх зберігати?'),
    [
      L('В отдельном защищённом месте, доступном при потере основного устройства; никому не отправлять.','In a separate secure place accessible if your primary device is lost; do not send them to anyone.','В окремому захищеному місці, доступному при втраті основного пристрою; нікому не надсилати.'),
      L('В открытом чате, чтобы всегда быстро найти.','In an open chat so you can find them quickly.','У відкритому чаті, щоб завжди швидко знайти.'),
      L('Только в телефоне, который служит единственным вторым фактором.','Only on the phone that is your sole second factor.','Лише в телефоні, який є єдиним другим фактором.'),
    ],0,
    L('Резервные коды помогают восстановить доступ, поэтому их нужно защищать как секреты и хранить так, чтобы потеря одного устройства не лишила вас всех способов входа.',
      'Recovery codes can restore access, so protect them as secrets and avoid losing all access methods with one device.',
      'Резервні коди допомагають відновити доступ, тому їх треба захищати як секрети й зберігати так, щоб втрата одного пристрою не позбавила всіх способів входу.')),
  question('access-lost','access','advanced',
    L('Вы потеряли телефон, на котором был второй фактор. Какой план восстановления безопаснее?',
      'You lost the phone used for your second factor. Which recovery plan is safer?',
      'Ви втратили телефон, на якому був другий фактор. Який план відновлення безпечніший?'),
    [
      L('Попросить незнакомого человека восстановить доступ за вас.','Ask an unknown person to recover access for you.','Попросити незнайому людину відновити доступ за вас.'),
      L('Использовать заранее подготовленный резервный способ или официальное восстановление; после входа отозвать потерянное устройство.','Use a prearranged backup method or official recovery; revoke the lost device after regaining access.','Використати заздалегідь підготовлений резервний спосіб або офіційне відновлення; після входу відкликати втрачений пристрій.'),
      L('Передать коды восстановления любому, кто обещает быстрый вход.','Share recovery codes with anyone promising fast access.','Передати коди відновлення будь-кому, хто обіцяє швидкий вхід.'),
    ],1,
    L('План восстановления лучше подготовить заранее. Официальные способы и отзыв потерянного устройства защищают аккаунт без передачи секретов третьим лицам.',
      'Prepare recovery in advance. Official recovery methods and revoking a lost device protect your account without sharing secrets with third parties.',
      'План відновлення краще підготувати заздалегідь. Офіційні способи й відкликання втраченого пристрою захищають акаунт без передачі секретів третім особам.')),
  question('access-email','access','intermediate',
    L('Основной аккаунт защищён MFA, но его восстановление идёт через электронную почту. Как укрепить защиту?',
      'Your main account has MFA, but recovery uses email. How can you strengthen security?',
      'Основний акаунт захищений MFA, але його відновлення відбувається через електронну пошту. Як посилити захист?'),
    [
      L('Ничего не менять: защита почты не связана с основным аккаунтом.','Do nothing: email security is unrelated to the main account.','Нічого не змінювати: захист пошти не пов’язаний з основним акаунтом.'),
      L('Установить одинаковые пароли для почты и основного аккаунта.','Use the same password for email and the main account.','Встановити однакові паролі для пошти й основного акаунта.'),
      L('Защитить почту отдельным сильным паролем и MFA, проверить её способы восстановления и активные сеансы.','Protect email with a distinct strong password and MFA; review its recovery methods and active sessions.','Захистити пошту окремим надійним паролем і MFA, перевірити її способи відновлення та активні сеанси.'),
    ],2,
    L('Почта часто позволяет сбросить пароли других аккаунтов. Защита резервных каналов не менее важна, чем защита основного входа.',
      'Email often allows password resets for other accounts. Protecting backup channels is as important as protecting the primary sign-in.',
      'Пошта часто дає змогу скинути паролі інших акаунтів. Захист резервних каналів не менш важливий, ніж захист основного входу.')),
]);

export const ACADEMY_CATEGORIES=['scams','passwords','access'];
export const ACADEMY_LEVELS=['basic','intermediate','advanced'];
const byId=new Map(ACADEMY_QUESTIONS.map(q=>[q.id,q]));
export function selectQuestions(category='all',difficulty='all') {
  if(!['all',...ACADEMY_CATEGORIES].includes(category)||!['all',...ACADEMY_LEVELS].includes(difficulty))return [];
  return ACADEMY_QUESTIONS.filter(q=>(category==='all'||q.category===category)&&(difficulty==='all'||q.difficulty===difficulty));
}
export function createQuiz({category='all',difficulty='all',ids=null}={}) {
  const available=selectQuestions(category,difficulty),allowed=new Set(available.map(q=>q.id));
  const order=ids===null?available.map(q=>q.id):Array.isArray(ids)?[...new Set(ids.filter(id=>allowed.has(id)))]:[];
  return {category,difficulty,ids:order,index:0,answers:[],phase:order.length?'question':'complete'};
}
export function currentQuestion(state) {return state.phase==='question'||state.phase==='feedback'?byId.get(state.ids[state.index])||null:null;}
export function answerQuiz(state,option) {
  const q=currentQuestion(state);
  if(state.phase!=='question'||!q||!Number.isInteger(option)||option<0||option>=q.options.length)return state;
  return {...state,phase:'feedback',answers:[...state.answers,{id:q.id,option,correct:option===q.correct}]};
}
export function nextQuiz(state) {
  if(state.phase!=='feedback')return state;
  return state.index+1>=state.ids.length?{...state,phase:'complete'}:{...state,index:state.index+1,phase:'question'};
}
export function quizProgress(state) {
  const correct=state.answers.filter(a=>a.correct).length,total=state.ids.length,answered=state.answers.length;
  return {correct,total,answered,percent:total?Math.round(correct/total*100):0};
}
export function retryMistakes(state) {
  return createQuiz({category:state.category,difficulty:state.difficulty,ids:state.answers.filter(a=>!a.correct).map(a=>a.id)});
}

const langIndex=lang=>lang==='en'?1:['uk','ua'].includes(lang)?2:0;
export function mountAcademy(root,{lang='ru'}={}) {
  const language=()=>typeof lang==='function'?lang():lang;
  const tr=value=>Array.isArray(value)?value[langIndex(language())]:labels[value]?.[langIndex(language())]||value;
  const make=(tag,cls,text)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(text!==undefined)a.textContent=text;return a;};
  const button=(label,fn,cls='pa-button')=>{const b=make('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
  let category='all',difficulty='all',state=null,disposed=false;
  const panel=make('section','pa-academy');
  root.replaceChildren(panel);
  const title=make('h3','pa-title',tr('title'));
  const intro=make('p','pa-muted',tr('intro'));
  const privacy=make('p','pa-privacy',tr('privacy'));
  const body=make('div','pa-body'),top=make('div','pa-top');
  const reset=button(tr('reset'),()=>{category='all';difficulty='all';state=null;render(true);},'pa-button pa-reset');
  top.append(title,reset);panel.append(top,intro,privacy,body);
  function focusHeading() {body.querySelector('[data-pa-heading]')?.focus({preventScroll:true});}
  function heading(text) {const h=make('h4','pa-heading',text);h.tabIndex=-1;h.dataset.paHeading='true';return h;}
  function configure() {
    const card=make('div','pa-card'),fields=make('div','pa-fields');
    card.append(heading(tr('setup')));
    const label=(title,control)=>{const e=make('label','',title);e.append(control);return e;};
    const cats=make('select'),levels=make('select');
    for(const value of ['all',...ACADEMY_CATEGORIES]){const opt=make('option','',tr(value));opt.value=value;cats.append(opt);}
    for(const value of ['all',...ACADEMY_LEVELS]){const opt=make('option','',tr(value==='all'?'any':value));opt.value=value;levels.append(opt);}
    cats.value=category;levels.value=difficulty;
    const count=make('p','pa-muted'),start=button(tr('start'),()=>{state=createQuiz({category,difficulty});render(true);},'pa-button pa-primary');
    const changed=()=>{category=cats.value;difficulty=levels.value;const n=selectQuestions(category,difficulty).length;count.textContent=tr('available')+': '+n;start.disabled=n===0;};
    cats.addEventListener('change',changed);levels.addEventListener('change',changed);
    fields.append(label(tr('category'),cats),label(tr('difficulty'),levels));card.append(fields,count,start);
    body.replaceChildren(card);changed();
  }
  function progressBar() {
    const p=quizProgress(state),bar=make('progress','pa-progress');bar.max=p.total||1;bar.value=p.answered;
    bar.setAttribute('aria-label',tr('answered')+': '+p.answered+' / '+p.total);
    const top=make('div','pa-progress-row');
    top.append(make('strong','',tr('answered')+': '+p.answered+' / '+p.total),make('span','pa-muted',tr('score')+': '+p.correct),bar);
    return top;
  }
  function showQuestion() {
    const q=currentQuestion(state);
    if(!q){body.replaceChildren(make('p','pa-muted',tr('noQuestions')));return;}
    const card=make('div','pa-card'),meta=make('div','pa-meta');
    meta.append(make('span','pa-chip',tr(q.category)),make('span','pa-chip',tr(q.difficulty)),make('span','pa-muted',tr('question')+' '+(state.index+1)+' / '+state.ids.length));
    const prompt=heading(tr(q.prompt));
    card.append(meta,prompt,make('p','pa-muted',tr('choose')));
    const group=make('div','pa-options');group.setAttribute('role','group');group.setAttribute('aria-label',tr('choose'));
    const last=state.phase==='feedback'?state.answers[state.answers.length-1]:null;
    q.options.forEach((value,i)=>{
      const option=button('',()=>{state=answerQuiz(state,i);render(false);body.querySelector('[data-pa-feedback]')?.focus({preventScroll:true});},'pa-option');
      option.append(make('span','pa-letter',String.fromCharCode(65+i)),make('span','pa-option-text',tr(value)));
      if(last){
        option.disabled=true;
        if(i===q.correct){option.classList.add('pa-correct');option.append(make('small','pa-option-mark',tr('correctAnswer')));}
        else if(i===last.option){option.classList.add('pa-wrong');option.append(make('small','pa-option-mark',tr('selected')));}
      }
      group.append(option);
    });
    card.append(group);
    if(last){
      const feedback=make('div','pa-feedback '+(last.correct?'pa-feedback-good':'pa-feedback-bad'));
      feedback.setAttribute('role','status');feedback.tabIndex=-1;feedback.dataset.paFeedback='true';
      feedback.append(make('strong','',tr(last.correct?'correct':'incorrect')+'!'),make('p','',tr(q.explanation)));
      card.append(feedback);
    }
    const actions=make('div','pa-actions');
    if(last)actions.append(button(tr(state.index+1===state.ids.length?'finish':'next'),()=>{state=nextQuiz(state);render(true);},'pa-button pa-primary'));
    actions.append(button(tr('restart'),()=>{state=createQuiz({category:state.category,difficulty:state.difficulty,ids:state.ids});render(true);}),
      button(tr('change'),()=>{state=null;render(true);}));
    card.append(actions);body.replaceChildren(progressBar(),card);
  }
  function results() {
    const p=quizProgress(state),card=make('div','pa-card'),summary=make('div','pa-score-card');
    summary.append(make('strong','pa-score',p.percent+'%'),make('p','',tr('score')+': '+p.correct+' / '+p.total));
    card.append(heading(tr('result')),summary,make('p','pa-muted',tr('disclaimer')));
    const wrong=state.answers.filter(a=>!a.correct);
    if(!wrong.length)card.append(make('p','pa-feedback pa-feedback-good',tr('perfect')));
    else {
      const review=make('details','pa-review'),summary=make('summary','',tr('review')+' ('+wrong.length+')');
      review.append(summary);
      for(const answer of wrong){
        const q=byId.get(answer.id);
        const item=make('div','pa-review-item');
        item.append(make('strong','',tr(q.prompt)),make('p','pa-muted',tr('selected')+': '+tr(q.options[answer.option])),
          make('p','',tr('correctAnswer')+': '+tr(q.options[q.correct])),make('p','pa-muted',tr(q.explanation)));
        review.append(item);
      }
      card.append(review);
    }
    const actions=make('div','pa-actions');
    if(wrong.length)actions.append(button(tr('retry'),()=>{state=retryMistakes(state);render(true);},'pa-button pa-primary'));
    actions.append(button(tr('restart'),()=>{state=createQuiz({category,difficulty});render(true);}),button(tr('change'),()=>{state=null;render(true);}));
    card.append(actions);body.replaceChildren(progressBar(),card);
  }
  function render(focus=false){
    if(disposed)return;
    panel.lang=['ru','en','uk'][langIndex(language())];
    title.textContent=tr('title');intro.textContent=tr('intro');privacy.textContent=tr('privacy');reset.textContent=tr('reset');
    if(!state)configure();else if(state.phase==='complete')results();else showQuestion();
    if(focus)focusHeading();
  }
  render();
  // No private input exists in this module: visibility/tab clearing preserves
  // the active learning session. Explicit reset, destroy, or reload clears it.
  return {clear(){},destroy(){disposed=true;state=null;panel.remove();}};
}
