// MIT — instructor speaking notes for the 11 lessons and the sandbox. Original lecture cues, not a textbook reprint.
export interface NoteQ { q: string; a: string }
export interface InstructorNote {
  talk: string[];
  ask: NoteQ[];
  takeaway: string[];
  miss: string[];
}

const N = (talk: string[], ask: NoteQ[], takeaway: string[], miss: string[]): InstructorNote => ({ talk, ask, takeaway, miss });

export const INSTRUCTOR_NOTES: Record<number, { en: InstructorNote; fa: InstructorNote }> = {
  1: {
    en: N(
      ['Point at the aircraft and the trim-altitude line: it is not climbing, but it is flying at trim.', 'Open the board (B) and show that A and B belong to this trim, not to every flight condition.'],
      [{ q: 'If the airspeed drops 10 %, does trim α go up or down?', a: 'Up. Less dynamic pressure needs a higher CL, so α rises and the elevator retrims.' }],
      ['Trim is the operating point. The linear model only lives near it.'],
      ['Students often say “trim means the aircraft is not flying.” Trim means the derivatives of the states are zero.'],
    ),
    fa: N(
      ['به هواپیما و خط ارتفاع تریم اشاره کنید: صعود نمی‌کند، اما در تریم در حال پرواز است.', 'تخته را با B باز کنید و نشان دهید A و B مال همین تریم هستند، نه هر شرایط پروازی.'],
      [{ q: 'اگر سرعت هوا ۱۰٪ کم شود، α تریم بالا می‌رود یا پایین؟', a: 'بالا. فشار دینامیکی کمتر به CL بیشتر نیاز دارد، پس α زیاد می‌شود و الویتور دوباره تریم می‌کند.' }],
      ['تریم نقطهٔ کار است. مدل خطی فقط نزدیک آن زندگی می‌کند.'],
      ['دانشجو اغلب می‌گوید «تریم یعنی هواپیما پرواز نمی‌کند.» تریم یعنی مشتق حالت‌ها صفر است.'],
    ),
  },
  2: {
    en: N(
      ['On the s-plane, point at the SP pair far left and high, then the PH pair near the origin.', 'Turn on the teaching grid and read ζ and ωn off the rays and arcs.'],
      [{ q: 'If the CG moves aft, do the SP poles move toward or away from the imaginary axis?', a: 'Toward it. Static margin and pitch stiffness fall.' }],
      ['Each complex pair is one mode: farther left dies faster, higher oscillates faster.'],
      ['A pole near the origin is not “unimportant”; the phugoid is slow, not small.'],
    ),
    fa: N(
      ['روی صفحهٔ s به جفت SP در سمت چپ و بالا، سپس جفت PH نزدیک مبدأ اشاره کنید.', 'شبکهٔ آموزشی را روشن کنید و ζ و ωn را از پرتوها و کمان‌ها بخوانید.'],
      [{ q: 'اگر مرکز جرم عقب برود، قطب‌های SP به محور موهومی نزدیک می‌شوند یا دور؟', a: 'نزدیک. حاشیهٔ ایستایی و سختی پیچ کم می‌شود.' }],
      ['هر جفت مختلط یک مود است: چپ‌تر یعنی میرایی سریع‌تر، بالاتر یعنی نوسان سریع‌تر.'],
      ['قطب نزدیک مبدأ «بی‌اهمیت» نیست؛ phugoid کند است، نه کوچک.'],
    ),
  },
  3: {
    en: N(
      ['Start pure SP: α and q move, V and θ barely move.', 'Then pure PH in free flight: speed and height trade, α almost constant.'],
      [{ q: 'If we start on the phugoid eigenvector, will α oscillate much?', a: 'No. α stays almost constant; the exchange is V and h.' }],
      ['An eigenvector is a shape: fixed ratios and phases among the states.'],
      ['Students mix “pure mode” with “small input.” A pulse usually wakes both modes.'],
    ),
    fa: N(
      ['SP خالص را شروع کنید: α و q حرکت می‌کنند، V و θ تقریباً نه.', 'سپس PH خالص در پرواز آزاد: سرعت و ارتفاع مبادله می‌شوند و α تقریباً ثابت است.'],
      [{ q: 'اگر روی بردار ویژهٔ phugoid شروع کنیم، آیا α زیاد نوسان می‌کند؟', a: 'نه. α تقریباً ثابت می‌ماند؛ مبادله بین V و h است.' }],
      ['بردار ویژه یک شکل است: نسبت و فاز ثابت میان حالت‌ها.'],
      ['دانشجو «مود خالص» را با «ورودی کوچک» یکی می‌گیرد. یک پالس معمولاً هر دو مود را بیدار می‌کند.'],
    ),
  },
  4: {
    en: N(
      ['Show the SP and PH ghosts on the time history: the total is their sum.', 'Point at the eigenvector bars: SP lives in α and q, PH in V and θ.'],
      [{ q: 'Can a free response be written as a sum of modal parts?', a: 'Yes, for the linear model. Each part keeps its own ζ, ωn and eigenvector.' }],
      ['Modal decomposition turns one messy trace into two textbook motions.'],
      ['The ghosts are linear-model parts, not a second nonlinear aircraft.'],
    ),
    fa: N(
      ['شبح‌های SP و PH را روی تاریخچه نشان دهید: پاسخ کل جمع آن‌هاست.', 'به میله‌های بردار ویژه اشاره کنید: SP در α و q است، PH در V و θ.'],
      [{ q: 'آیا پاسخ آزاد را می‌توان جمع سهم مودها نوشت؟', a: 'بله، برای مدل خطی. هر سهم ζ، ωn و بردار ویژهٔ خودش را نگه می‌دارد.' }],
      ['تجزیهٔ مودی یک ردّ به‌هم‌ریخته را به دو حرکت کتابی تبدیل می‌کند.'],
      ['شبح‌ها سهم مدل خطی هستند، نه یک هواپیمای غیرخطی دوم.'],
    ),
  },
  5: {
    en: N(
      ['Press C and watch the SP poles move left on the s-plane.', 'Open the board and compare open-loop A with A − BK.'],
      [{ q: 'Does the SAS change the phugoid on purpose?', a: 'The lesson SAS places the short period and keeps the open-loop phugoid.' }],
      ['Feedback changes the plant poles: A becomes A − BK.'],
      ['Students think a damper “adds friction in the picture.” It changes the closed-loop eigenvalues.'],
    ),
    fa: N(
      ['C را بزنید و حرکت قطب‌های SP به چپ را روی صفحهٔ s ببینید.', 'تخته را باز کنید و A حلقه‌باز را با A − BK مقایسه کنید.'],
      [{ q: 'آیا SAS عمداً phugoid را عوض می‌کند؟', a: 'SAS درس short-period را جایگذاری می‌کند و phugoid حلقه‌باز را نگه می‌دارد.' }],
      ['بازخورد قطب‌های پلنت را عوض می‌کند: A به A − BK تبدیل می‌شود.'],
      ['دانشجو فکر می‌کند میراکننده «در تصویر اصطکاک اضافه می‌کند.» در واقع مقادیر ویژهٔ حلقه‌بسته عوض می‌شوند.'],
    ),
  },
  6: {
    en: N(
      ['Play the gust and point at the fast SP wiggle, then the slow PH swell.', 'Toggle SAS and snapshot the open-loop run first, then compare.'],
      [{ q: 'Will a short vertical gust wake the short period, the phugoid, or both?', a: 'Both. The fast α motion is SP; the later speed/height motion is PH.' }],
      ['A gust enters through air-relative velocity, then the modes ring.'],
      ['The first peak is not “the gust force”; it is the short-period response.'],
    ),
    fa: N(
      ['تندباد را پخش کنید و به لرزش سریع SP، سپس تورم کند PH اشاره کنید.', 'اول SAS را خاموش و اجرا را snapshot کنید، بعد مقایسه کنید.'],
      [{ q: 'تندباد قائم کوتاه short-period را بیدار می‌کند، phugoid را، یا هر دو را؟', a: 'هر دو. حرکت سریع α همان SP است؛ حرکت بعدی سرعت/ارتفاع همان PH است.' }],
      ['تندباد از راه سرعت نسبت به هوا وارد می‌شود، سپس مودها زنگ می‌زنند.'],
      ['قلهٔ اول «نیروی تندباد» نیست؛ پاسخ short-period است.'],
    ),
  },
  7: {
    en: N(
      ['Use the top or rear camera. Point at β, p and r moving together: that is Dutch roll.', 'Read the DR eigenvector bars: β, p̂ and r̂ keep fixed ratios.'],
      [{ q: 'Is Dutch roll a yaw-only motion?', a: 'No. Yaw and roll oscillate together; on this model the roll part is large.' }],
      ['Dutch roll is one complex pair, not two separate yaw and roll stories.'],
      ['A large |p| does not mean the mode is “roll subsidence.”'],
    ),
    fa: N(
      ['دوربین بالا یا پشت را انتخاب کنید. به حرکت هم‌زمان β، p و r اشاره کنید: این Dutch roll است.', 'میله‌های بردار ویژهٔ DR را بخوانید: β، p̂ و r̂ نسبت ثابت دارند.'],
      [{ q: 'آیا Dutch roll فقط حرکت یاو است؟', a: 'نه. یاو و رول با هم نوسان می‌کنند؛ در این مدل سهم رول بزرگ است.' }],
      ['Dutch roll یک جفت مختلط است، نه دو داستان جدا برای یاو و رول.'],
      ['|p| بزرگ به معنای roll subsidence نیست.'],
    ),
  },
  8: {
    en: N(
      ['After an aileron step, p rises and then settles: roll subsidence.', 'Release from a bank and watch the slow spiral.'],
      [{ q: 'After the aileron step, does p keep growing?', a: 'No. Roll damping balances the aileron moment and p levels off.' }],
      ['Lateral motion = Dutch roll + roll subsidence + spiral.'],
      ['A stable spiral returns slowly; it is not the same as roll damping.'],
    ),
    fa: N(
      ['پس از پلهٔ شهپر، p بالا می‌رود و می‌نشیند: roll subsidence.', 'از یک زاویهٔ رول رها کنید و spiral کند را ببینید.'],
      [{ q: 'پس از پلهٔ شهپر، آیا p همچنان بزرگ می‌شود؟', a: 'نه. میرایی رول گشتاور شهپر را متعادل می‌کند و p ثابت می‌شود.' }],
      ['حرکت جانبی = Dutch roll + roll subsidence + spiral.'],
      ['spiral پایدار آهسته برمی‌گردد؛ با میرایی رول یکی نیست.'],
    ),
  },
  9: {
    en: N(
      ['Show open-loop, SAS and LQR poles on the same s-plane.', 'Move one LQR weight and watch the closed-loop poles and peak |δe|.'],
      [{ q: 'Does a larger Q weight always make the ride better?', a: 'It can cut the state peak, but |δe| and other states may grow. Show the trade.' }],
      ['LQR chooses K from Q and R; the poles are a consequence, not the only score.'],
      ['Students treat LQR as “SAS with more letters.” Show the cost and the weights.'],
    ),
    fa: N(
      ['قطب‌های حلقه‌باز، SAS و LQR را روی یک صفحهٔ s نشان دهید.', 'یک وزن LQR را جابه‌جا کنید و قطب‌های حلقه‌بسته و قلهٔ |δe| را ببینید.'],
      [{ q: 'آیا وزن بزرگ‌تر Q همیشه پرواز را بهتر می‌کند؟', a: 'ممکن است قلهٔ حالت را کم کند، اما |δe| و حالت‌های دیگر بزرگ شوند. مصالحه را نشان دهید.' }],
      ['LQR بهرهٔ K را از Q و R برمی‌گزیند؛ قطب‌ها پیامد هستند، نه تنها نمره.'],
      ['دانشجو LQR را «SAS با حروف بیشتر» می‌بیند. هزینه و وزن‌ها را نشان دهید.'],
    ),
  },
  10: {
    en: N(
      ['Compare open-loop Dutch roll with the LQR closed loop on the rear or top view.', 'Point at both δa and δr: the controller uses both surfaces.'],
      [{ q: 'Can a yaw damper alone level the wings after a bank release?', a: 'Not as well. The φ weight makes this LQR an attitude hold, not only a damper.' }],
      ['Lateral LQR is Dutch-roll damping plus wings-level, using aileron and rudder.'],
      ['A smaller β peak is not the whole story if φ stays banked.'],
    ),
    fa: N(
      ['Dutch roll حلقه‌باز را با حلقه‌بستهٔ LQR در نمای پشت یا بالا مقایسه کنید.', 'به هر دو δa و δr اشاره کنید: کنترل‌گر از هر دو سطح استفاده می‌کند.'],
      [{ q: 'آیا فقط میراکنندهٔ یاو پس از رهاسازی رول بال‌ها را تراز می‌کند؟', a: 'نه به همان خوبی. وزن φ این LQR را نگه‌دارندهٔ وضعیت می‌کند، نه فقط میراکننده.' }],
      ['LQR جانبی یعنی میرایی Dutch roll به‌اضافهٔ تراز بال، با شهپر و سکان عمودی.'],
      ['قلهٔ کوچک‌تر β تمام داستان نیست اگر φ همچنان رول بماند.'],
    ),
  },
  11: {
    en: N(
      ['Show truth, measurement and estimate on the same plot.', 'Point at the ±2σ band: the filter reports its own uncertainty.'],
      [{ q: 'Can the filter separate inertial α from a vertical gust with these sensors?', a: 'Only weakly. The lesson shows that limit instead of hiding it.' }],
      ['A Kalman filter is a model plus sensors; unmodelled bias walks outside the band.'],
      ['A smooth estimate is not automatically a true state.'],
    ),
    fa: N(
      ['حقیقت، اندازه‌گیری و تخمین را روی یک نمودار نشان دهید.', 'به باند ±2σ اشاره کنید: فیلتر عدم‌قطعیت خودش را گزارش می‌کند.'],
      [{ q: 'آیا فیلتر با این حسگرها α اینرسی را از تندباد قائم جدا می‌کند؟', a: 'فقط ضعیف. درس این محدودیت را نشان می‌دهد، پنهان نمی‌کند.' }],
      ['فیلتر کالمن مدل به‌اضافهٔ حسگر است؛ بایاس مدل‌نشده از باند بیرون می‌زند.'],
      ['تخمین نرم لزوماً حالت حقیقی نیست.'],
    ),
  },
  12: {
    en: N(
      ['Let a student pick an input, then refuse an impossible trim out loud.', 'Snapshot the open-loop run, switch LQR on, and compare peaks.'],
      [{ q: 'If the sandbox refuses V = 20 m/s, is the engine broken?', a: 'No. Trim would need more than 100 % throttle, so the run is refused.' }],
      ['The sandbox uses the same plant as the lessons, with guard rails.'],
      ['A refused case is a result, not a crash.'],
    ),
    fa: N(
      ['بگذارید دانشجو یک ورودی انتخاب کند، سپس تریم ناممکن را با صدای بلند رد کنید.', 'اجرای حلقه‌باز را snapshot کنید، LQR را روشن کنید و قله‌ها را مقایسه کنید.'],
      [{ q: 'اگر سندباکس V = 20 m/s را رد کند، موتور خراب است؟', a: 'نه. تریم به بیش از ۱۰۰٪ دریچهٔ گاز نیاز دارد، پس اجرا رد می‌شود.' }],
      ['سندباکس همان پلنت درس‌ها را با نرده‌های ایمنی به کار می‌برد.'],
      ['حالت ردشده یک نتیجه است، نه ازکارافتادگی.'],
    ),
  },
};
