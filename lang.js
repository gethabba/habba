/* English and Arabic. The English sentence is the key, so the code stays readable and
   English output is unchanged. Loaded in <head>, before anything is drawn.

   Display only. Everything saved in the ledger (unit, dosage form, calculation note) stays
   in one fixed form, so a medicine has one stock card whichever language is on screen.
   Digits stay 0-9 in both languages, as printed on the packs. */
const PharmacyLang=(()=>{
  const key='personal-language',choices=['system','en','ar'];
  const read=()=>{try{const v=localStorage.getItem(key);return choices.includes(v)?v:'system'}catch{return 'system'}};
  const phone=()=>typeof navigator!=='undefined'&&/^ar\b/i.test(navigator.languages?.[0]||navigator.language||'')?'ar':'en';
  let ar=(read()==='system'?phone():read())==='ar';

  const words={
    // Frame, menu and alerts
    'Habba':'حبّة','Loading':'جارٍ التحميل','Review data is on. Check every product against the pack.':'بيانات المراجعة مفعّلة. طابق كل صنف مع العلبة.',
    'Ledger':'السجل','Count':'العد','Paper':'الورق','Main':'القائمة الرئيسية','More options':'خيارات أخرى','Refresh':'تحديث','Export CSV':'تصدير CSV','Print logsheet':'طباعة السجل',
    'Appearance':'المظهر','System':'النظام','Light':'فاتح','Dark':'داكن','Language':'اللغة',
    'Loading stock cards…':'جارٍ تحميل بطاقات الأصناف…','Save not yet confirmed':'لم يتأكد الحفظ بعد','Check and retry':'تحقق وأعد المحاولة','Resume stock review':'متابعة مراجعة المخزون',
    'Stock alerts':'تنبيهات المخزون','Expiry window':'فترة الانتهاء','Within 30 days':'خلال 30 يومًا','Within 60 days':'خلال 60 يومًا','Within 90 days':'خلال 90 يومًا','Within 180 days':'خلال 180 يومًا','Within a year':'خلال سنة','Close':'إغلاق',
    'Ledger view':'عرض السجل','Stock cards':'بطاقات الأصناف','History':'الحركات','Search stock':'البحث في المخزون','Name or strength':'الاسم أو التركيز','Entry type':'نوع القيد','All entries':'كل القيود','All items':'كل الأصناف',
    'Times are Kuwait time. Personal notes only. Do not enter patient details.':'الأوقات بتوقيت الكويت. ملاحظات شخصية فقط. لا تكتب بيانات المرضى.',
    'Receive':'استلام','New entry':'قيد جديد','No stock recorded yet':'لا يوجد مخزون مسجّل بعد','Start with stock you already have, or record your first delivery with Receive.':'ابدأ بالمخزون الموجود لديك، أو سجّل أول توريد بزر «استلام».',
    'No matching entries':'لا توجد نتائج','Clear search':'مسح البحث','No matching cards.':'لا توجد بطاقات مطابقة.',
    'Count differences':'فروقات الجرد','Low stock':'مخزون منخفض','Batch expiry':'انتهاء التشغيلات','Similar cards':'بطاقات متشابهة','Expiry dates':'تواريخ الانتهاء',
    '{n} count difference to check':'فروقات جرد للمراجعة: {n}','{n} count differences to check':'فروقات جرد للمراجعة: {n}','{n} card low on stock':'أصناف منخفضة المخزون: {n}','{n} cards low on stock':'أصناف منخفضة المخزون: {n}','{n} batch expiring':'تشغيلات تقترب من الانتهاء: {n}','{n} batches expiring':'تشغيلات تقترب من الانتهاء: {n}','{n} similar card':'بطاقات متشابهة: {n}','{n} similar cards':'بطاقات متشابهة: {n}',
    'Expired and upcoming dates from recorded deliveries and opening balances. Check batches on the shelf. Undated stock is not included.':'التواريخ المنتهية والقادمة من التوريدات والأرصدة الافتتاحية المسجّلة. راجع التشغيلات على الرف. المخزون بلا تاريخ غير مشمول.',
    'Only cards with stock alerts enabled are monitored. Set limits on a stock card.':'تُراقَب فقط البطاقات التي فُعّلت تنبيهاتها. حدّد الحدود من بطاقة الصنف.',
    'Earlier counts that differed and did not update the balance. Recount to bring the balance up to date.':'عمليات جرد سابقة ظهر فيها فرق ولم تحدّث الرصيد. أعد الجرد لتحديث الرصيد.',
    'These separate cards have equivalent product details. Check both histories. No balances have been merged.':'هذه بطاقات منفصلة لها بيانات الصنف نفسها. راجع حركات كل منها. لم تُدمج أي أرصدة.',
    'Counted {a}, expected {b}':'المعدود {a}، المتوقع {b}','Difference':'الفرق','Minimum reached':'وصل إلى الحد الأدنى','Reorder':'أعد الطلب',
    'Balance {a}, alert at {b}, reorder at {c}':'الرصيد {a}، التنبيه عند {b}، إعادة الطلب عند {c}','Last entry #{n}, balance {a}':'آخر قيد {n}، الرصيد {a}',
    'Batch {x}':'التشغيلة {x}','No batch number':'بلا رقم تشغيلة','{x}, expires {d} ({left})':'{x}، تنتهي في {d} ({left})','expired':'منتهية','today':'اليوم','Check what is left on the shelf.':'راجع المتبقي على الرف.','Recount':'إعادة الجرد',
    // Stock limits
    '{card}. Balance {n}.':'{card}. الرصيد {n}.','Enter {unit}, not cartons. Set the reorder level at or above the minimum.':'أدخل عدد {unit} وليس الكراتين. اجعل حد إعادة الطلب مساويًا للحد الأدنى أو أعلى منه.',
    'Minimum stock':'الحد الأدنى للمخزون','Reorder at or below':'أعد الطلب عند هذا الحد أو أقل','Cancel':'إلغاء','Turn off':'إيقاف','Save':'حفظ','Stock limits turned off.':'أُوقفت تنبيهات المخزون.','Stock limits saved.':'حُفظت حدود المخزون.','Could not save.':'تعذّر الحفظ.',
    'Alert at {a}, reorder at {b}':'التنبيه عند {a}، إعادة الطلب عند {b}','No stock alerts set':'لا توجد تنبيهات','Edit limits':'تعديل الحدود','Set limits':'تحديد الحدود',
    // Entries
    'Stock received':'وارد مخزون','Opening balance':'رصيد افتتاحي','Physical count':'جرد فعلي','Stock issued':'صرف مخزون','Reversal':'عكس قيد',
    'Record receipt':'تسجيل الوارد','Set opening balance':'تسجيل الرصيد الافتتاحي','Record count':'تسجيل الجرد','Record issue':'تسجيل الصرف','Confirm reversal':'تأكيد العكس',
    'Balance':'الرصيد','Expected':'المتوقع','{n}, unchanged':'{n}، دون تغيير','Balance unchanged.':'الرصيد لم يتغيّر.','Reverses {n}':'يعكس القيد {n}','Reversed by {n}':'عُكس بالقيد {n}','Reversed':'معكوس','Reverse':'عكس','Reverse entry {n}, {kind}':'عكس القيد {n}، {kind}',
    'Copied to paper, {when}':'نُسخ إلى الورق، {when}','Waiting for paper':'بانتظار النسخ إلى الورق','Last entry {when}':'آخر قيد {when}','{card}. Balance {n} {unit}. Last entry {when}':'{card}. الرصيد {n} {unit}. آخر قيد {when}',
    'Batch':'التشغيلة','Expires':'الانتهاء','Reference':'المرجع','Note':'ملاحظة','Pharmacist':'صيدلي','Today, {t}':'اليوم، {t}','Yesterday, {t}':'أمس، {t}',
    'Ledger not up to date.':'السجل غير محدّث.','Select Refresh.':'اختر «تحديث».','Unable to read stock cards.':'تعذّرت قراءة بطاقات الأصناف.',
    // Paper
    'Paper lines':'أسطر الورق','To copy':'للنسخ','Copied':'تم النسخ','To copy ({n})':'للنسخ ({n})','Copied ({n})':'منسوخ ({n})','Undo':'تراجع','Paper, {n} line to copy':'الورق، أسطر للنسخ: {n}','Paper, {n} lines to copy':'الورق، أسطر للنسخ: {n}',
    'Entry {n} is already on paper. Write this correction on paper too.':'القيد {n} مكتوب على الورق. اكتب هذا التصحيح على الورق أيضًا.','Entry {n} is not on paper yet. Check both lines before copying.':'القيد {n} غير مكتوب على الورق بعد. راجع السطرين قبل النسخ.',
    'Reversed by {n} after this line was copied. Copy the correction too.':'عُكس بالقيد {n} بعد نسخ هذا السطر. انسخ التصحيح أيضًا.','Reversed by {n}. Check both lines before copying.':'عُكس بالقيد {n}. راجع السطرين قبل النسخ.',
    '{unit} counted':'{unit} (جرد)','Copied to paper':'تم نسخه إلى الورق','Mark line {n} as copied to paper':'تعليم السطر {n} كمنسوخ إلى الورق','Nothing to copy':'لا يوجد ما يُنسخ',
    'Every saved entry is marked as copied to paper.':'كل القيود المحفوظة معلّمة كمنسوخة إلى الورق.','Saved entries appear here until you mark them as copied to paper.':'تظهر القيود المحفوظة هنا حتى تعلّمها كمنسوخة إلى الورق.',
    'Line {n}, {kind}, {item}, {qty}. Show in full':'السطر {n}، {kind}، {item}، {qty}. عرض كامل','{n} counted':'المعدود {n}','Show one line at a time':'عرض سطر واحد في كل مرة','Show more ({n} left)':'عرض المزيد (المتبقي {n})','Show all lines in full':'عرض كل الأسطر كاملة',
    'Latest 30 lines.':'آخر 30 سطرًا.','Copied {when}':'نُسخ {when}','Move back':'إرجاع','Move line {n} back to To copy':'إرجاع السطر {n} إلى «للنسخ»','No copied lines yet':'لا توجد أسطر منسوخة بعد',
    'Lines you mark as copied appear here. You can move a line back if you marked it by mistake.':'تظهر هنا الأسطر التي علّمتها كمنسوخة. يمكنك إرجاع السطر إذا علّمته بالخطأ.',
    '{n} marked as copied. Balance unchanged.':'عُلّم السطر {n} كمنسوخ. الرصيد لم يتغيّر.','{n} moved back to To copy. Balance unchanged.':'أُرجع السطر {n} إلى «للنسخ». الرصيد لم يتغيّر.','Status not confirmed.':'لم تتأكد الحالة.',
    'Connection interrupted. Status not confirmed. Tap again to retry the same action.':'انقطع الاتصال ولم تتأكد الحالة. اضغط مرة أخرى لإعادة المحاولة نفسها.',
    // Printed sheet and CSV
    'Medicine':'الدواء','Date':'التاريخ','Entry':'القيد','Received':'الوارد','Other change':'تغيير آخر','Details':'التفاصيل','Counted {a}, difference {b}':'المعدود {a}، الفرق {b}',
    'Kuwait time':'توقيت الكويت','Medication':'الدواء','Strength':'التركيز','Form':'الشكل','Unit':'الوحدة','Transaction':'الحركة','Running balance':'الرصيد الجاري','Expiry':'الانتهاء','Notes':'ملاحظات','Reversed entry':'القيد المعكوس','Profile':'المستخدم','Paper status':'حالة الورق','Paper status time':'وقت حالة الورق','Awaiting paper':'بانتظار الورق',
    // Review
    'Close entry':'إغلاق القيد','Edit calculation':'تعديل الحساب','What did you count?':'ماذا عددت؟','Update balance':'تحديث الرصيد','Add to balance':'إضافة إلى الرصيد','How much did you count?':'ما الذي شمله العد؟','All locations':'كل المواقع','One section only':'قسم واحد فقط',
    'Subtotal only. Finish the other locations before updating the balance.':'مجموع جزئي فقط. أكمل المواقع الأخرى قبل تحديث الرصيد.','Transaction type':'نوع الحركة','Stock card':'بطاقة الصنف',
    'Start typing a medicine name':'ابدأ بكتابة اسم الدواء','Product':'المنتج','Dosage form':'الشكل الدوائي','e.g. 10/160 mg':'مثال: \u206610/160 mg\u2069','e.g. Tablet':'مثال: قرص','Stock unit':'وحدة المخزون','Quantity':'الكمية','Balance now':'الرصيد الآن','Balance after':'الرصيد بعدها',
    'Count note (optional)':'ملاحظة الجرد (اختياري)','Reason for the difference or recount':'سبب الفرق أو إعادة الجرد','Batch, expiry and reference':'التشغيلة والانتهاء والمرجع','Batch number':'رقم التشغيلة','Expiry date':'تاريخ الانتهاء','Receipt or document reference':'رقم الإيصال أو المستند','Reason for reversal':'سبب العكس',
    'Choose the form or brand':'اختر الشكل أو الاسم التجاري','Reverse {n}, {kind} of {q}':'عكس القيد {n}، {kind}، {q}','Review stock':'مراجعة المخزون','Original quantity':'الكمية الأصلية','Quantity counted':'الكمية المعدودة',
    'Add this to your card {x}. For a different item, change the name.':'إضافة هذا إلى بطاقتك {x}. لصنف مختلف غيّر الاسم.',
    'Record a separate delivery despite matching receipt {n} ({q}).':'تسجيل توريد منفصل رغم تطابقه مع الوارد {n} ({q}).','Reverse {n} even though count {m} later confirmed {q}.':'عكس القيد {n} رغم أن الجرد {m} أكّد لاحقًا {q}.',
    'Existing card: {x}':'بطاقة موجودة: {x}','New card: {x}':'بطاقة جديدة: {x}',
    'Stock changed or the starting balance is unknown. Recheck this count.':'تغيّر المخزون أو أن الرصيد السابق غير معروف. أعد التحقق من هذا العد.','Product changed. Recheck the pack size and extras.':'تغيّر الصنف. أعد التحقق من حجم العلبة والكميات الإضافية.',
    'I verified the product and quantity.':'تحققت من الصنف والكمية.','I verified the product and quantity, {sizes} per pack.':'تحققت من الصنف والكمية، وحجم العلبة {sizes}.','{a} or {b}':'{a} أو {b}',
    'Choose Physical count or Stock received.':'اختر «جرد فعلي» أو «وارد مخزون».','Choose all locations or one section.':'اختر «كل المواقع» أو «قسم واحد فقط».','Section subtotal only. No difference or balance change will be logged.':'مجموع قسم واحد فقط. لن يُسجّل أي فرق أو تغيير في الرصيد.',
    'Enter the dosage form printed on the pack.':'أدخل الشكل الدوائي المكتوب على العلبة.','Multiple matching cards. Select the correct stock card.':'توجد عدة بطاقات مطابقة. اختر البطاقة الصحيحة.','Select the product form or brand.':'اختر شكل المنتج أو اسمه التجاري.','Check strength. This matches another product option.':'راجع التركيز. فهو يطابق منتجًا آخر.',
    'The unit or dosage form does not match the selected product.':'الوحدة أو الشكل الدوائي لا يطابق المنتج المختار.','Enter the strength on the pack.':'أدخل التركيز المكتوب على العلبة.','This stock card already has movements. Choose Stock received for a delivery.':'هذه البطاقة لها حركات مسجّلة. اختر «وارد مخزون» لتسجيل توريد.',
    'Enter a valid whole quantity.':'أدخل كمية صحيحة بلا كسور.','Insufficient stock. This would create a negative balance.':'المخزون غير كافٍ. سيصبح الرصيد سالبًا.','Result exceeds the allowed quantity.':'الناتج يتجاوز الكمية المسموح بها.','The unit differs from the calculator. Check the stock card.':'الوحدة تختلف عن الحاسبة. راجع بطاقة الصنف.',
    'The balance will be set to what you counted.':'سيصبح الرصيد مساويًا لما عددته.','This starts the card at {q}.':'ستبدأ البطاقة برصيد {q}.','The count matches. The balance stays {q}.':'الجرد مطابق. يبقى الرصيد {q}.','The balance will change from {a} to {q}. Difference: {d}.':'سيتغيّر الرصيد من {a} إلى {q}. الفرق: {d}.',
    'Only enter newly delivered stock.':'أدخل المخزون الوارد حديثًا فقط.','Enter existing stock once, before the first receipt.':'أدخل المخزون الموجود مرة واحدة، قبل أول وارد.','A correction is added. The original entry stays on the log.':'يُضاف تصحيح، ويبقى القيد الأصلي في السجل.','This quantity will be deducted from the balance.':'ستُخصم هذه الكمية من الرصيد.',
    'This reference and batch already appear on this card. Check for a duplicate.':'هذا المرجع وهذه التشغيلة موجودان في البطاقة. تأكد من عدم التكرار.','Saving…':'جارٍ الحفظ…','Continue counting':'متابعة العد','Tick the box below to save.':'ضع علامة في المربع أدناه للحفظ.',
    'Choose an action':'اختر إجراءً',
    '{kind}, {card}, {n}. Check this entry before making another. A retry sends the same entry only.':'{kind}، {card}، {n}. تحقق من هذا القيد قبل إضافة غيره. إعادة المحاولة ترسل القيد نفسه فقط.',
    'Receipt recorded: {x}, {n}.':'سُجّل الوارد: {x}، القيد {n}.','Opening balance saved: {x}, {n}.':'حُفظ الرصيد الافتتاحي: {x}، القيد {n}.','Count recorded: {x}, {n}.':'سُجّل الجرد: {x}، القيد {n}.','Reversal saved: {x}, {n}.':'حُفظ العكس: {x}، القيد {n}.','Issue recorded: {x}, {n}.':'سُجّل الصرف: {x}، القيد {n}.',
    'Balance is now {q}.':'الرصيد الآن {q}.','It is waiting to be copied to paper.':'بانتظار نسخه إلى الورق.','Refresh and review your count.':'حدّث وراجع العد.','Connection interrupted. Check the saved entry before retrying.':'انقطع الاتصال. تحقق من القيد المحفوظ قبل إعادة المحاولة.',
    'Complete all required fields.':'أكمل كل الحقول المطلوبة.','Count changed. Reopen the calculator.':'تغيّر العد. افتح الحاسبة من جديد.','Enable tab storage before saving.':'فعّل تخزين المتصفح قبل الحفظ.','No pending calculator count. Start a new calculation.':'لا يوجد عد بانتظار المراجعة. ابدأ حسابًا جديدًا.','Save not confirmed.':'لم يتأكد الحفظ.',
    // Calculator
    'Count stock':'عد المخزون','Name or brand':'الاسم أو الاسم التجاري','Draft unavailable. Keep this page open.':'تعذّر حفظ المسودة. أبقِ هذه الصفحة مفتوحة.','Select product':'اختر المنتج','What are you counting?':'ماذا تعد؟','Counting unit':'وحدة العد','Cartons':'كراتين','Shelf':'رف',
    'Layers (height)':'الطبقات (الارتفاع)','Reset gaps':'إلغاء النواقص','Reset map':'إعادة ضبط الخريطة','Extras':'كميات إضافية','Check extras':'راجع الكميات الإضافية','Extras, included':'كميات إضافية (محسوبة)','Add section':'إضافة قسم','Total':'الإجمالي','Next':'التالي','Done':'تم','Start over':'البدء من جديد','Copy':'نسخ','Review':'مراجعة','Select and copy':'حدّد وانسخ',
    'Columns':'الأعمدة','Rows':'الصفوف','Shipping cartons':'كراتين الشحن','Packs per carton':'العلب في كل كرتون','{unit} per carton':'عدد {unit} في كل كرتون','{unit} per pack':'عدد {unit} في كل علبة','Additional packs':'علب كاملة إضافية','Loose (outside map): {unit}':'{unit} المفردة خارج الخريطة','Extra {unit}':'{unit} الإضافية',
    'Decrease {x}':'إنقاص {x}','Increase {x}':'زيادة {x}','e.g. {n}':'مثال: {n}',
    'Creams and ointments: count each tube once, not the grams.':'الكريمات والمراهم: كل أنبوب يُعد مرة واحدة، وليس بالغرامات.','Count each eye drop bottle once, not the drops or mL.':'كل عبوة قطرة تُعد مرة واحدة، وليس بعدد القطرات أو الملليلترات.','Count individual pens, not doses or injection units.':'عد الأقلام نفسها، وليس الجرعات أو الوحدات.',
    'Caplets are counted as tablets. Use the number printed on the pack, not the strength in mg.':'الكابليت يُحسب كأقراص. استخدم العدد المكتوب على العلبة، وليس التركيز بالملغ.','Use the number of tablets printed on the pack, not the strength in mg.':'استخدم عدد الأقراص المكتوب على العلبة، وليس التركيز بالملغ.','Count one product and one pack size at a time.':'عد صنفًا واحدًا وحجم علبة واحدًا في كل مرة.',
    'Use at least one layer.':'أدخل طبقة واحدة على الأقل.','Use whole numbers only, 0–9.':'استخدم أعدادًا صحيحة فقط، من 0 إلى 9.','Use up to 9 digits.':'استخدم 9 أرقام كحد أقصى.','Enter at least 1 per pack.':'أدخل 1 على الأقل في العلبة.',
    'Check the highlighted numbers.':'راجع الأرقام المحددة.','Enter the pack size for the unit total.':'أدخل حجم العلبة لحساب الإجمالي.','Fill in the blank counts.':'أدخل الأعداد الناقصة.','Finish the incomplete section.':'أكمل القسم غير المكتمل.','Incomplete':'غير مكتمل','Edit':'تعديل','Editing section {n}':'تعديل القسم {n}','Remove':'حذف',
    'Too large for the map and 3D view. Use + Add section to count smaller areas.':'المساحة أكبر من أن تظهر في الخريطة والعرض ثلاثي الأبعاد. استخدم «إضافة قسم» لعد مساحات أصغر.','{a} missing, {b} open':'الناقص {a}، المفتوح {b}','{n} missing. Edit the map':'الناقص {n}. تعديل الخريطة','Missing or open packs?':'علب ناقصة أو مفتوحة؟','{x}?':'{x}؟','{x}: {n}':'{x}: {n}',
    'Shelf size changed. Reset gaps or restore {x}.':'تغيّر حجم الرف. ألغِ النواقص أو أعد المقاسات إلى {x}.','Pack size changed. Review the open packs and apply the map again.':'تغيّر حجم العلبة. راجع العلب المفتوحة وطبّق الخريطة من جديد.','One item per position':'قطعة واحدة في كل خانة','One pack per position':'علبة واحدة في كل خانة','({n} open)':'(المفتوح {n})','{n} in open packs':'{n} في علب مفتوحة',
    'Select the product before logging.':'اختر المنتج قبل التسجيل.','This strength belongs to another product option. Check the pack.':'هذا التركيز يخص منتجًا آخر. راجع العلبة.','Enter the strength printed on the pack.':'أدخل التركيز المكتوب على العلبة.','Check the counting unit for {x} ({form}).':'راجع وحدة العد للصنف {x} ({form}).','Quantity too large to log.':'الكمية أكبر من أن تُسجّل.','Log fewer sections together.':'سجّل عددًا أقل من الأقسام معًا.','Check the strength on the pack.':'راجع التركيز على العلبة.',
    'Use verified size: {q} per pack':'استخدام الحجم المؤكد: {q} في العلبة','Enable session storage to transfer a count.':'فعّل تخزين الجلسة لنقل العد.',
    'Remove section {n} from this count?':'حذف القسم {n} من هذا العد؟','Mark every position in this section as full?':'تحديد كل الخانات في هذا القسم كممتلئة؟','Clear all sections of this calculation? Logged stock will not change.':'مسح كل أقسام هذا الحساب؟ لن يتغيّر المخزون المسجّل.','Discard the unfinished calculation? Logged stock will not change.':'تجاهل الحساب غير المكتمل؟ لن يتغيّر المخزون المسجّل.',
    'Discard':'تجاهل','Unfinished count':'عد غير مكتمل','Resume count':'متابعة العد','Discard and start new':'تجاهل والبدء من جديد','Saved on this device, {t}':'محفوظ على هذا الجهاز، {t}','Saved in this tab, {t}':'محفوظ في هذه الصفحة، {t}',
    // Shelf map
    'Missing packs':'العلب الناقصة','Missing {unit}':'الناقص من {unit}','All layers':'كل الطبقات','Layer {z}, bottom':'الطبقة {z}، السفلية','Layer {z}, top':'الطبقة {z}، العلوية','Layer {z}':'الطبقة {z}','Apply':'تطبيق','Edit in 2D':'التعديل في 2D','Back':'رجوع','Shelf view':'عرض الرف','2D grid':'شبكة 2D','3D view':'عرض 3D','Choose a layer':'اختر طبقة','Edit positions':'تعديل الخانات','Missing pack':'علبة ناقصة','Open pack':'علبة مفتوحة',
    'Tap a space to mark it empty. Tap a number to toggle an entire row or column.':'اضغط على خانة لتحديدها كفارغة. اضغط على رقم لتحديد صف أو عمود كامل.','Full':'ممتلئ','Missing':'ناقص','Some layers':'بعض الطبقات','Redo':'إعادة','Restore all layers':'استعادة كل الطبقات','All':'الكل','Toggle entire layer':'تبديل الطبقة كاملة','Toggle entire layer {z}':'تبديل الطبقة {z} كاملة','Toggle all layers':'تبديل كل الطبقات',
    'Row {y}':'الصف {y}','Column {x}':'العمود {x}','Row {y}, Column {x}':'الصف {y}، العمود {x}','row {y}, column {x}':'الصف {y}، العمود {x}',
    'Check open packs against the new pack size or restore all layers.':'راجع العلب المفتوحة حسب حجم العلبة الجديد أو استعد كل الطبقات.','Tap the opened pack and enter the full strips left, or the number left if it has no strips. It replaces that full pack; do not also count it as extra stock.':'اضغط على العلبة المفتوحة وأدخل عدد الشرائط الكاملة المتبقية، أو العدد المتبقي إذا لم تكن فيها شرائط. تحل محل العلبة الكاملة، فلا تحسبها مرة أخرى ككمية إضافية.',
    'Enter a pack size above 1 to mark open packs.':'أدخل حجم علبة أكبر من 1 لتحديد العلب المفتوحة.','Choose a single layer to edit open packs.':'اختر طبقة واحدة لتعديل العلب المفتوحة.','{q} remaining':'المتبقي {q}','{a} of {b} missing':'الناقص {a} من {b}','{n} open with {q} left':'المفتوح {n}، والمتبقي فيها {q}',
    'open, {n} left':'مفتوحة، المتبقي {n}','contains open packs':'فيها علب مفتوحة','missing':'ناقصة','missing in some layers':'ناقصة في بعض الطبقات','full':'ممتلئة',
    // Open pack
    '{n} per strip':'{n} في الشريط','Strips of another size':'شرائط بحجم آخر','Full strips':'شرائط كاملة','Common strip sizes':'أحجام الشرائط الشائعة','{unit} per strip':'عدد {unit} في الشريط','Type any size':'اكتب أي حجم','Full strips left':'الشرائط الكاملة المتبقية','Full pack: {q}':'العلبة الكاملة: {q}','How many {unit} are left?':'كم بقي من {unit}؟','By strip':'بالشريط','By {unit}':'بعدد {unit}',
    'Strips of a different size':'شرائط بحجم مختلف','{unit} left':'المتبقي من {unit}','Part of a full pack':'جزء من علبة كاملة','Mark missing':'تحديد كناقصة','Mark full':'تحديد كممتلئة','Set':'تحديد','Set {n} left':'تحديد المتبقي {n}',
    'of {q} left':'من أصل {q}','of {q} left, {n} used':'من أصل {q}، المستخدم {n}','Enter how many {unit} are in each strip.':'أدخل عدد {unit} في كل شريط.','Nothing left means this pack is empty. Mark it missing instead.':'لا شيء متبقٍ يعني أن العلبة فارغة. حدّدها كناقصة.','That is a full pack. Mark it full instead.':'هذه علبة كاملة. حدّدها كممتلئة.',
    'More than a full pack ({n}). Check the strips. Count stock outside this pack as Loose outside the map.':'أكثر من علبة كاملة ({n}). راجع الشرائط. احسب ما هو خارج هذه العلبة ضمن المفردة خارج الخريطة.',
    'Total after Apply: {q}':'الإجمالي بعد التطبيق: {q}','This section after Apply: {q}':'هذا القسم بعد التطبيق: {q}','(now {n})':'(الآن {n})',
    // 3D
    'Layers shown':'الطبقات المعروضة','View only':'للعرض فقط','Drag to turn the shelf. To change packs, use the 2D grid.':'اسحب لتدوير الرف. لتعديل العلب استخدم شبكة 2D.','Rotate left':'تدوير لليسار','Rows (R) {r}, columns (C) {c}, layers (L) {l}.':'الصفوف (ص) {r}، الأعمدة (ع) {c}، الطبقات (ط) {l}.','Hidden inside: {n}. Separate the layers to see.':'مخفي في الداخل: {n}. افصل الطبقات لرؤيته.','Layer {a} of {n}. Drag up or down for the rest.':'الطبقة {a} من أصل {n}. اسحب لأعلى أو لأسفل لرؤية الباقي.','Layers {a} to {b} of {n}. Drag up or down for the rest.':'الطبقات من {a} إلى {b} من أصل {n}. اسحب لأعلى أو لأسفل لرؤية الباقي.','Rotate right':'تدوير لليمين','Top':'العلوية','Bottom':'السفلية','{x}, {a} of {b}':'{x}، {a} من {b}','{n} open, {m} left':'المفتوح {n}، المتبقي {m}','Reset view':'إعادة العرض','Show all layers':'عرض كل الطبقات','Stack layers':'ضم الطبقات','Separate layers':'فصل الطبقات','{x} in stock':'{x} موجودة',
    '{r} rows, {c} columns, {l} layer. {m} missing.':'الصفوف {r}، الأعمدة {c}، الطبقات {l}. الناقص {m}.','{r} rows, {c} columns, {l} layers. {m} missing.':'الصفوف {r}، الأعمدة {c}، الطبقات {l}. الناقص {m}.','Use arrow keys to rotate.':'استخدم أسهم لوحة المفاتيح للتدوير.','Layer to inspect':'الطبقة المعروضة','All {n} layers':'كل الطبقات ({n})','Layer {z} (top)':'الطبقة {z} (العلوية)','Layer {z} (bottom)':'الطبقة {z} (السفلية)',
    // Count and review screens
    'Set to {unit}. Tap to change or add a name.':'الوحدة: {unit}. اضغط للتغيير أو لإضافة اسم.','Subtotal only. Count the rest before updating the balance.':'مجموع جزئي فقط. أكمل عد الباقي قبل تحديث الرصيد.','Counting in {unit}':'العد بوحدة {unit}','Caplets, counted as tablets':'كابليت، يُحسب كأقراص',
    'Change':'تغيير','Calculator':'الآلة الحاسبة','Clear':'مسح الكل','Percent':'بالمئة','Divide':'تقسيم','Times':'ضرب','Minus':'ناقص','Plus':'زائد','Point':'فاصلة عشرية','Equals':'يساوي','Cannot divide by 0':'لا يمكن القسمة على 0','For quick sums only. It does not change your count or your ledger.':'للحسابات السريعة فقط. لا تغيّر عدّك ولا سجلك.','Tap the calculator button beside the Habba logo, or at the top of {count}, for an ordinary calculator.':'لفتح آلة حاسبة عادية، اضغط زر الآلة الحاسبة بجانب شعار حبّة أو في أعلى شاشة {count}.','It is for quick sums only. It never changes your count or your ledger, and nothing you type in it is saved.':'هي للحسابات السريعة فقط. لا تغيّر عدّك ولا سجلك أبدًا، ولا يُحفظ ما تكتبه فيها.','Add':'إضافة','Back to the count':'العودة إلى العد',
    'Printed on the pack.':'العدد المكتوب على العلبة.',
    'Loose packs':'علب مفردة','Full packs outside the cartons.':'علب ممتلئة خارج الكراتين.','Full packs outside this shelf.':'علب ممتلئة خارج هذا الرف.',
    'Loose {unit}':'{unit} المفردة','Single {unit} left over.':'{unit} المتبقية خارج العلب.','Not the ones in open packs.':'لا تشمل ما في العلب المفتوحة.',
    'Loose packs or {unit}':'إضافة العلب أو {unit} المفردة','In open packs':'في العلب المفتوحة',
    '{n} missing':'الناقص {n}','{n} open':'المفتوح {n}','Fill in the shelf size first.':'أدخل أبعاد الرف أولًا.',
    'Section {n} of {m}':'القسم {n} من {m}','Previous section':'القسم السابق','Next section':'القسم التالي','Sections':'الأقسام','Remove section {n}':'حذف القسم {n}','Section {n}':'القسم {n}',
    'Section {n} is incomplete.':'القسم {n} غير مكتمل.','New count':'عد جديد',
    'Record as':'نوع التسجيل','Sets the balance to what you counted':'يضبط الرصيد على ما عددته','Adds a new delivery':'يضيف توريدًا جديدًا',
    'Is this all your stock of {x}?':'هل هذا كل مخزونك من {x}؟','Is this all your stock of this medicine?':'هل هذا كل مخزونك من هذا الدواء؟','Yes, all':'نعم، كله','No, only part':'لا، جزء منه فقط',
    'Answer whether this is all your stock.':'أجب هل هذا كل مخزونك.','What you counted':'ما عددته',
    // Own items: anything that is not a medicine
    'Pieces (own item)':'قطع (صنف خاص)','Boxes (own item)':'علب (صنف خاص)','Layers: {x} stacked on top of each other':'طبقات: {x} مكدّسة فوق بعضها','Cartons: the {x} came in shipping cartons':'كراتين: وصلت {x} في كراتين شحن','Shelf: rows × columns':'رف: صفوف × أعمدة','Add another number to multiply':'أضف رقمًا آخر للضرب','Remove layers':'إزالة الطبقات','one in each space':'واحدة في كل خانة','in each carton':'في كل كرتون','in each box':'في كل علبة',
    'Name and strength':'الاسم والتركيز','Add before you review':'أضِفه قبل المراجعة','Choose…':'اختر…','Choose what you are counting.':'اختر ما تعدّه.','Choose how it is packed.':'اختر طريقة التعبئة.','Cartons × boxes × {unit}':'كراتين × علب × {unit}','Cartons × {unit}':'كراتين × {unit}','{unit} only, counted one by one':'{unit} فقط، تُعدّ واحدة واحدة','Boxes × {unit}':'علب × {unit}',
    'Cartons → Boxes':'كراتين ← علب','Boxes only':'علب فقط',
    'How is it packed?':'كيف هو مُعبّأ؟','Rows × Columns':'صفوف × أعمدة','Cartons → Boxes → {unit}':'كراتين ← علب ← {unit}','Boxes → {unit}':'علب ← {unit}','Cartons → {unit}':'كراتين ← {unit}','{unit} only':'{unit} فقط',
    'Boxes per carton':'العلب في كل كرتون','{unit} per box':'عدد {unit} في كل علبة','Loose boxes':'علب مفردة','Loose boxes or {unit}':'إضافة العلب أو {unit} المفردة','Full boxes outside the cartons.':'علب ممتلئة خارج الكراتين.','Full boxes outside these rows.':'علب ممتلئة خارج هذه الصفوف.',
    'Patches':'لصقات','Count each patch, not the strength printed per hour.':'عُدّ كل لصقة على حدة، لا التركيز المطبوع لكل ساعة.',
    'See it in 3D':'شاهده بالأبعاد الثلاثية','Does this look like your shelf? Tap to turn it.':'هل يشبه هذا رفّك؟ اضغط لتدويره.','Too many packs to draw here. Tap to open the 3D view.':'العلب كثيرة على الرسم هنا. اضغط لفتح العرض الثلاثي الأبعاد.',
    'Used':'صرف','Receive another':'استلام صنف آخر','Count next':'عد الصنف التالي',
    'In {shelf}, tap the row with the small map and touch each empty space. For an opened pack, tap the strips that were taken out.':'في {shelf} اضغط السطر الذي فيه الخريطة الصغيرة والمس كل مكان فارغ. للعبوة المفتوحة اضغط الأشرطة التي أُخرجت.','The balance is what Habba says you have. A count is what is on the shelf. Tap {review}, then choose one of these.':'الرصيد هو ما يقوله حبّة أنه عندك. العد هو ما على الرف. اضغط {review} ثم اختر أحد هذين.','For a box of tablets or capsules that was opened, tap {opened} and tap the strips that were taken out. It replaces one of the boxes you typed.':'لعلبة أقراص أو كبسولات مفتوحة اضغط {opened} ثم اضغط الأشرطة التي أُخرجت. تحل محل علبة من العلب التي كتبتها.','Tap {looseBoxes} for full boxes that are outside the cartons.':'اضغط {looseBoxes} للعلب الكاملة خارج الكراتين.','A count started from a stock card is already a count of that card. If it differs from the ledger by a tenth or more, choose a reason before you save.':'العد الذي يبدأ من بطاقة صنف هو جرد لتلك البطاقة. إذا اختلف عن السجل بالعُشر أو أكثر فاختر سببًا قبل الحفظ.','To start, count the shelf: the first count of a medicine becomes its balance. {opening} is for a balance you take from the paper register instead.':'للبدء عُدّ الرف: أول عد للصنف يصبح رصيده. {opening} هو لرصيد تأخذه من السجل الورقي بدلًا من ذلك.','{receive} and {used} are the quick ways to enter a delivery or stock that left.':'{receive} و{used} هما الطريق السريع لإدخال وارد أو مخزون خرج.','{cards} shows every balance. Tap a card to open its page, with its entries.':'{cards} تعرض كل الأرصدة. اضغط بطاقة لفتح صفحتها وفيها قيودها.','On a card, {count} at the bottom counts that medicine. After you save, {next} takes you to the next one.':'في البطاقة، {count} في الأسفل يعد ذلك الصنف. بعد الحفظ ينقلك {next} إلى الصنف التالي.','Lines of one medicine are copied oldest first. An entry and its reversal are deleted together, once both are copied.':'تُنسخ سطور الصنف الواحد من الأقدم إلى الأحدث. القيد وعكسه يُحذفان معًا بعد نسخهما كليهما.',
    'So far':'حتى الآن','Opened box':'علبة مفتوحة','An opened box':'علبة مفتوحة','Another opened box':'علبة مفتوحة أخرى','{q} left':'الباقي {q}','Remove this opened box':'إزالة هذه العلبة المفتوحة','It replaces one of the boxes you typed. It is not added on top.':'تحل محل علبة من العلب التي كتبتها. لا تُضاف فوقها.','Nothing left means this box is empty. Take it off the number of boxes.':'لا شيء باقٍ يعني أن العلبة فارغة. اطرحها من عدد العلب.','That is a full box. It is already in the number of boxes.':'هذه علبة كاملة. هي محسوبة في عدد العلب.','More than a full box ({n}). Check the strip size.':'أكثر من علبة كاملة ({n}). راجع حجم الشريط.','This section with this box: {q}':'هذا القسم مع هذه العلبة: {q}','Total with this box: {q}':'الإجمالي مع هذه العلبة: {q}','More opened boxes than boxes. Check the number of boxes.':'العلب المفتوحة أكثر من عدد العلب. راجع عدد العلب.','An opened box no longer fits the box size. Tap it to check.':'علبة مفتوحة لم تعد تناسب حجم العلبة. اضغطها للمراجعة.','First type how many {unit} a full box holds.':'اكتب أولًا كم {unit} في العلبة الكاملة.','Balance kept':'رصيد مُرحَّل','Copy {n} first':'انسخ {n} أولًا','Lines of one medicine are copied oldest first.':'تُنسخ سطور الصنف الواحد من الأقدم إلى الأحدث.','{n} marked as copied. It stays until reversal {m} is copied too. They are deleted together.':'عُلّم السطر {n} كمنسوخ. يبقى حتى يُنسخ عكس القيد {m} أيضًا. يُحذفان معًا.','The paper register is the official record. Mark a line only after you write it there. 10 seconds later it is deleted from this phone; the balance stays.':'السجل الورقي هو السجل المعتمد. علّم السطر فقط بعد كتابته فيه. بعد 10 ثوانٍ يُحذف من هذا الهاتف ويبقى الرصيد.','Delivery saved, {n}.':'حُفظ الوارد، {n}.','Balance saved, {n}.':'حُفظ الرصيد، {n}.','Count saved, {n}.':'حُفظ الجرد، {n}.','Reversal saved, {n}.':'حُفظ عكس القيد، {n}.','Use saved, {n}.':'حُفظ الصرف، {n}.','Balance {q}.':'الرصيد {q}.','Stock card: {x}':'بطاقة الصنف: {x}','It was a delivery':'كان واردًا','Not explained yet':'لم يُعرف السبب بعد','Why is it different? A reason is needed.':'ما سبب الفرق؟ يلزم ذكر السبب.','Or type the reason':'أو اكتب السبب','Change what is counted':'تغيير ما يُعد','First count of this medicine. It starts the card.':'أول عد لهذا الصنف. به تبدأ البطاقة.','{n} s':'{n} ث',
    'Count a medicine on the shelf. The count becomes its first balance.':'عُدّ صنفًا على الرف. يصبح العد رصيده الأول.','Count your first medicine':'عُدّ أول صنف','Type a balance from the register':'اكتب رصيدًا من السجل الورقي',
    '{q} short':'ناقص {q}','{q} over':'زائد {q}','Matches the ledger':'مطابق للسجل','{p}% of the ledger balance':'{p}% من رصيد السجل','The ledger says none':'الرصيد في السجل صفر','Nothing to correct.':'لا شيء يحتاج إلى تصحيح.',
    'Ledger':'السجل','Counted':'المعدود','Count again':'أعد العد','Why is it different? (optional)':'ما سبب الفرق (اختياري)',
    'Used, not recorded':'صُرف ولم يُسجّل','Expired or damaged':'منتهي أو تالف','Earlier count was wrong':'العد السابق كان خطأ','Delivery not recorded':'وارد لم يُسجّل','Returned to stock':'أُرجع إلى المخزون',
    'Count next: {x}':'عد الصنف التالي: {x}','All {n} counted today':'عُدّت كل الأصناف اليوم ({n})','Counted today: {a} of {b}':'عُدّ اليوم: {a} من {b}','Next: {x}':'التالي: {x}','Counted today':'عُدّ اليوم',
    '{unit} in one strip':'عدد {unit} في الشريط الواحد','Strip size':'حجم الشريط','How to count it':'طريقة العد','Strips taken out':'الشرائط المأخوذة',
    'Tap each strip that was taken out':'اضغط على كل شريط أُخذ من العلبة','How many strips were taken out?':'كم شريطًا أُخذ من العلبة؟',
    'Strip {n}, taken out':'الشريط {n} مأخوذ','Strip {n}, in the pack':'الشريط {n} في العلبة',
    'A full pack of {q} is not made of strips of {n}. Check the strip size.':'العلبة الكاملة فيها {q} ولا تتكوّن من شرائط حجمها {n}. راجع حجم الشريط.',
    'More strips than a full pack holds ({n}).':'أكثر من شرائط العلبة الكاملة ({n}).',
    'More than a full pack ({n}). Count stock outside this pack as Loose outside the map.':'أكثر من علبة كاملة ({n}). احسب ما هو خارج هذه العلبة ضمن المفردة خارج الخريطة.',
    'Tap each space that is empty. Tap it again to put it back. Tap a number for a whole row or column.':'اضغط على كل خانة فارغة. اضغط عليها مرة أخرى لإرجاعها. اضغط على رقم لتحديد صف أو عمود كامل.',
    'Tap the opened pack, then tap the strips that were taken out. It replaces that full pack; do not also count it as extra stock.':'اضغط على العلبة المفتوحة ثم اضغط على الشرائط التي أُخذت منها. تحل محل العلبة الكاملة، فلا تحسبها مرة أخرى ككمية إضافية.',
    'Any missing? Tap them off here':'هل ينقص شيء؟ اضغط هنا لتحديده','Any missing or opened? Tap them off here':'هل توجد علب ناقصة أو مفتوحة؟ اضغط هنا لتحديدها',
    'For an opened pack, choose {open}, tap the pack, then tap the strips that were taken out. If it has no strips, enter the number left. Do not add it again as loose stock.':'للعلبة المفتوحة اختر {open} ثم اضغط على العلبة ثم على الشرائط التي أُخذت منها. إذا لم تكن فيها شرائط فأدخل العدد المتبقي. لا تضفه مرة أخرى ضمن المفردة.',
    'Shelf':'رف','One by one':'واحدة واحدة','Counted one at a time':'تُعد واحدة واحدة','Not in boxes, counted one at a time':'ليست في علب، تُعد واحدة واحدة','Rows × columns × layers':'صفوف × أعمدة × طبقات','Something else…':'شيء آخر…',
    'Packed as at the last count. Check that it still is.':'التعبئة كما في آخر عد. تأكد أنها لم تتغيّر.','Your medicines':'أدويتك',
    'Own item':'صنف خاص','Other medicine':'دواء آخر','Pieces':'قطع','Boxes':'علب','Item name':'اسم الصنف','Size (optional)':'المقاس (اختياري)','e.g. Gloves':'مثال: قفازات','e.g. Large':'مثال: كبير','Count in':'وحدة العد','Your items':'أصنافك','Kind of item':'نوع الصنف',
    'Count every piece, for example each glove in the box.':'عدّ كل قطعة، مثل كل قفاز داخل العلبة.','Count whole boxes only. Choose Pieces to count what is inside.':'عدّ العلب الكاملة فقط. اختر «قطع» لعد ما بداخلها.',
    'Counted in {unit}':'العد بوحدة {unit}','New medicine or item':'دواء أو صنف جديد','Enter the name of the item.':'أدخل اسم الصنف.',
    // Units
    'Tablets':'أقراص','Capsules':'كبسولات','Caplets':'كابليت','Pens':'أقلام','Tubes':'أنابيب','Drops':'قطرات','Eye drops':'قطرات عين','Eye drop bottles':'عبوات قطرة','Bottles':'زجاجات','Vials':'قوارير','Ampoules':'أمبولات','Sachets':'أكياس','Inhalers':'بخاخات','Items':'قطع','Other':'أخرى',
    // Tutorial and user guide
    'User guide':'دليل الاستخدام','Help':'مساعدة','Show the tutorial':'عرض الشرح السريع','Skip':'تخطٍّ','Start counting':'ابدأ العد','{n} of {m}':'{n} من {m}',
    'Could not open the print screen.':'تعذّر فتح شاشة الطباعة.','Could not open the share screen. Nothing was exported.':'تعذّر فتح شاشة المشاركة. لم يُصدَّر أي شيء.',
    'Welcome to Habba':'مرحبًا بك في حبّة','Count your stock, keep a running balance, and see what still has to be copied to paper. This takes about a minute.':'عدّ مخزونك، واحتفظ برصيد محدّث، واعرف ما لم يُنسخ إلى الورق بعد. يستغرق الشرح دقيقة تقريبًا.',
    'The total is worked out for you':'الإجمالي يُحسب تلقائيًا','In {packed}, choose {cartons}, {boxesOnly} or {shelf}, and type the numbers. The total appears by itself. Tap the top row to say what you are counting.':'في {packed} اختر {cartons} أو {boxesOnly} أو {shelf}، واكتب الأعداد. يظهر الإجمالي تلقائيًا. اضغط السطر العلوي لتحديد ما تعدّه.',
    'Mark the gaps on a shelf':'حدّد الفراغات على الرف','In {shelf}, tap the row with the small map and touch each empty space. For an opened pack, enter only what is left in it.':'في {shelf} اضغط السطر الذي فيه الخريطة الصغيرة ثم المس كل خانة فارغة. وللعلبة المفتوحة أدخل المتبقي فيها فقط.',
    'Say what you counted':'حدّد ما عددته','Tap {review}, then choose one of these.':'اضغط {review} ثم اختر أحد الخيارين.','The balance becomes the number you counted.':'يصبح الرصيد هو العدد الذي عددته.','The delivery is added to the balance.':'تُضاف الكمية الواردة إلى الرصيد.',
    'Find it again, copy it to paper':'ارجع إليه وانسخه إلى الورق','{ledger} keeps every entry and its balance. {paper} lists the entries you have not copied yet. Do not rely on Habba alone: a phone can lose its data, so write every count on paper too. Never write patient details.':'يحفظ {ledger} كل قيد ورصيده. ويعرض {paper} القيود التي لم تنسخها بعد. لا تعتمد على حبّة وحده، فقد يفقد الهاتف بياناته، لذلك اكتب كل عدّ على الورق أيضًا. لا تكتب بيانات المرضى أبدًا.',
    'To read more, open the menu in {ledger} and choose {guide}.':'لمعرفة المزيد افتح القائمة في {ledger} واختر {guide}.',
    'Count cartons':'عد الكراتين','Open {count}. Tap the top row to enter the name and strength, and choose tablets, capsules, patches or another kind from the menu.':'افتح {count}. اضغط السطر العلوي لإدخال الاسم والتركيز، واختر من القائمة الأقراص أو الكبسولات أو اللصقات أو نوعًا آخر.','In {packed}, choose {cartons}. Enter the shipping cartons, the boxes in each carton and the number in each box. With no cartons, choose {boxesOnly}. Tubes and other single items are counted one by one: the carton holds them directly.':'في {packed} اختر {cartons}. أدخل عدد كراتين الشحن، والعلب في كل كرتون، والعدد في كل علبة. إذا لم تكن هناك كراتين فاختر {boxesOnly}. الأنابيب والأصناف المفردة الأخرى تُعدّ واحدة واحدة: يحتويها الكرتون مباشرة.',
    'Use the number of tablets on the pack, not the strength in mg. Count creams by the tube and eye drops by the bottle.':'استخدم عدد الأقراص المكتوب على العلبة، وليس التركيز بالملغ. عدّ الكريمات بالأنبوب وقطرات العين بالعبوة.','Tap the last line of the card to add full packs or loose tablets that are outside the cartons.':'اضغط السطر الأخير في البطاقة لإضافة علب كاملة أو أقراص مفردة خارج الكراتين.','The name and strength are only needed when you save.':'الاسم والتركيز مطلوبان عند الحفظ فقط.',
    'Gloves, disposables and other items':'القفازات والمستهلكات والأصناف الأخرى','Open {count}, tap the top row and choose {own} in the menu.':'افتح {count} واضغط السطر العلوي واختر {own} من القائمة.','Type any name, such as gloves or syringes. The size is optional.':'اكتب أي اسم، مثل قفازات أو محاقن. المقاس اختياري.','Choose {pieces} to count every piece, or {boxes} to count whole boxes only.':'اختر {pieces} لعد كل قطعة، أو {boxes} لعد العلب الكاملة فقط.','Pieces and boxes have separate cards and are never added together. Count each item the same way every time.':'للقطع والعلب بطاقات منفصلة ولا تُجمع معًا أبدًا. عدّ كل صنف بالطريقة نفسها في كل مرة.','Next time, tap it under Your items instead of typing it again.':'في المرة التالية اضغط عليه ضمن «أصنافك» بدلًا من كتابته من جديد.','In {ledger}, {create} and {receive} also have {own}.':'في {ledger} يوجد خيار {own} أيضًا في {create} و{receive}.',
    'Use the arrows to move between sections, or tap the middle to see them all.':'استخدم الأسهم للتنقل بين الأقسام، أو اضغط في الوسط لعرضها كلها.',
    'Count a shelf':'عد الرف','In {packed}, choose {shelf}. Enter the rows, the columns and the number in each box.':'في {packed} اختر {shelf}. أدخل الصفوف والأعمدة والعدد في كل علبة.','Layers are packs stacked on top of each other. Leave 1 if nothing is stacked.':'الطبقات هي علب مكدّسة بعضها فوق بعض. اترك الرقم 1 إذا لم تكن العلب مكدّسة.','If some packs are missing or opened, tap the row with the small map.':'إذا كانت هناك علب ناقصة أو مفتوحة فاضغط السطر الذي فيه الخريطة الصغيرة.',
    'Missing and opened packs':'العلب الناقصة والمفتوحة','Tap a space to mark it missing. Tap a row or column number to mark the whole line.':'اضغط على خانة لتحديدها كناقصة. اضغط على رقم الصف أو العمود لتحديده كاملًا.','If packs are stacked, choose the layer first. {all} marks the same space in every layer.':'إذا كانت العلب مكدّسة فاختر الطبقة أولًا. خيار {all} يحدّد الخانة نفسها في كل طبقة.','For an opened pack, choose {open}, tap the pack and enter the full strips left, or the number left if it has no strips. Do not add it again as loose stock.':'للعلبة المفتوحة اختر {open} ثم اضغط على العلبة وأدخل عدد الشرائط الكاملة المتبقية، أو العدد المتبقي إذا لم تكن فيها شرائط. لا تضفه مرة أخرى ضمن المفردة.','In the 3D view, {apart} shows every pack on every layer. With many layers, drag up or down.':'في عرض 3D، يعرض زر {apart} كل علبة في كل طبقة. إذا كانت الطبقات كثيرة، اسحب لأعلى أو لأسفل.','Tap {apply} to use your changes. The 3D view is only for looking.':'اضغط {apply} لاعتماد التغييرات. عرض 3D للمشاهدة فقط.',
    'Count in more than one place':'العد في أكثر من مكان','Tap {add} for a second shelf, or for another pack size of the same medicine. The sections are added together.':'اضغط {add} لرف ثانٍ أو لحجم علبة آخر من الدواء نفسه. تُجمع الأقسام معًا.','If you stop halfway, your count is kept. Choose {resume} next time.':'إذا توقفت في المنتصف يبقى عدّك محفوظًا. اختر {resume} في المرة التالية.',
    'Save a count or a delivery':'تسجيل جرد أو توريد','Tap {review} when the total is right.':'اضغط {review} عندما يكون الإجمالي صحيحًا.','Choose {physical} if you counted everything you have. The balance becomes that number, and any difference is noted.':'اختر {physical} إذا عددت كل ما لديك. يصبح الرصيد هو هذا العدد، ويُسجّل أي فرق.','Choose {received} for a new delivery. It is added to the balance.':'اختر {received} للتوريد الجديد. تُضاف الكمية إلى الرصيد.','If you counted only part of the stock, choose {one}. Nothing is saved until you finish the rest.':'إذا عددت جزءًا من المخزون فقط فاختر {one}. لا يُسجّل أي شيء حتى تكمل الباقي.','Check the medicine, strength and pack size before you save. You can add the batch, expiry date and reference.':'راجع الدواء والتركيز وحجم العلبة قبل التسجيل. يمكنك إضافة التشغيلة وتاريخ الانتهاء والمرجع.',
    'Opening balance and stock used':'الرصيد الافتتاحي والمخزون المصروف','In {ledger}, tap {create} and choose the transaction type.':'في {ledger} اضغط {create} واختر نوع الحركة.','{opening} is stock you had before using the app. Enter it once, before any other entry.':'{opening} هو المخزون الموجود لديك قبل استخدام التطبيق. أدخله مرة واحدة قبل أي قيد آخر.','{issued} is stock that left. It is taken off the balance.':'{issued} هو المخزون الذي خرج. يُخصم من الرصيد.','{receive} is the quick way to enter a delivery.':'{receive} هو الطريق السريع لتسجيل التوريد.','Each medicine, strength and form has its own card. Write the strength the same way every time.':'لكل دواء وتركيز وشكل دوائي بطاقة خاصة. اكتب التركيز بالطريقة نفسها في كل مرة.',
    'Find a balance or an entry':'البحث عن رصيد أو قيد','{cards} shows every balance. Tap a card to see its entries.':'تعرض {cards} كل الأرصدة. اضغط على بطاقة لرؤية قيودها.','{history} shows all entries, newest first. Use the search box to find a medicine.':'تعرض {history} كل القيود من الأحدث إلى الأقدم. استخدم خانة البحث للوصول إلى دواء.',
    // Privacy policy
    'Privacy policy':'سياسة الخصوصية',
    'Habba does not collect, send or sell any information. The developer cannot see what you enter.':'لا يجمع تطبيق حبّة أي معلومات ولا يرسلها ولا يبيعها. لا يستطيع المطوّر رؤية ما تدخله.',
    'What Habba keeps on your phone':'ما يحفظه حبّة على هاتفك',
    'Names of medicines and items, strengths and forms, amounts, batch numbers, expiry dates, references, notes, stock limits, paper marks and unfinished counts.':'أسماء الأدوية والأصناف وتركيزاتها وأشكالها، والكميات، وأرقام التشغيلات، وتواريخ الانتهاء، والمراجع، والملاحظات، وحدود المخزون، وعلامات الورق، والعد غير المكتمل.',
    'Your choice of language and appearance, and the pack sizes you used last.':'اختيارك للغة والمظهر، وأحجام العلب التي استخدمتها مؤخرًا.',
    'Patient and health information':'معلومات المرضى والصحة',
    'Habba does not ask for, collect or handle patient data or health information about any person.':'لا يطلب حبّة بيانات المرضى ولا المعلومات الصحية لأي شخص، ولا يجمعها ولا يتعامل معها.',
    'Medicine names and amounts describe the stock on your shelf, not the people who take it.':'تصف أسماء الأدوية وكمياتها المخزون على الرف، لا الأشخاص الذين يستخدمونها.',
    'Habba is for stock only. Never write names or other details of patients.':'حبّة مخصّص للمخزون فقط. لا تكتب أبدًا أسماء المرضى أو أي بيانات عنهم.',
    'What Habba does not do':'ما لا يفعله حبّة',
    'There is no account, no advertising and no tracking.':'لا يوجد حساب ولا إعلانات ولا تتبّع.',
    'Habba does not use your camera, location, contacts or photos.':'لا يستخدم حبّة الكاميرا أو الموقع أو جهات الاتصال أو الصور.',
    'Habba does not send your entries to the developer or to anyone else.':'لا يرسل حبّة قيودك إلى المطوّر ولا إلى أي جهة أخرى.',
    'When information leaves your phone':'متى تخرج المعلومات من هاتفك',
    'Your entries leave the phone if you export or print them. You choose where they go, and the privacy rules of that app or service then apply.':'تخرج قيودك من الهاتف إذا صدّرتها أو طبعتها. أنت تختار وجهتها، وتنطبق عليها بعد ذلك قواعد الخصوصية في ذلك التطبيق أو الخدمة.',
    'On Android, the last exported file stays in private storage of the app until the next export or until you erase all data.':'على أندرويد يبقى آخر ملف صدّرته في مساحة التطبيق الخاصة حتى التصدير التالي أو حتى تمسح كل البيانات.',
    'On Android, your entries are never in an online backup. Moving to a new phone by cable or Wi-Fi can copy them to it.':'على أندرويد لا تدخل قيودك في أي نسخة احتياطية على الإنترنت. عند الانتقال إلى هاتف جديد بالكابل أو Wi-Fi قد تُنسخ إليه.',
    'On an iPhone, your own iCloud or computer backup can include your entries. Apple keeps an iCloud backup for you, and the developer cannot open it.':'على آيفون قد تتضمن نسختك الاحتياطية في iCloud أو على حاسوبك قيودك. تحفظ Apple نسخة iCloud لك، ولا يستطيع المطوّر فتحها.',
    'If you allow it in your phone settings, Apple or Google can send the developer general crash and usage reports. Habba does not add your entries to them.':'إذا سمحت بذلك في إعدادات هاتفك، فقد ترسل Apple أو Google إلى المطوّر تقارير عامة عن الأعطال والاستخدام. لا يضيف حبّة قيودك إليها.',
    'Deleting your information':'حذف معلوماتك',
    'You can delete one entry, one card or all data inside the app.':'يمكنك حذف قيد واحد أو بطاقة واحدة أو كل البيانات من داخل التطبيق.',
    'Deleting the app deletes its entries from the phone. Files you exported and backups you made are not deleted.':'حذف التطبيق يحذف قيوده من الهاتف. لا تُحذف الملفات التي صدّرتها ولا النسخ الاحتياطية التي أنشأتها.',
    'Security':'الأمان',
    'Your entries are protected by the lock on your phone. Habba has no password of its own, so keep your phone locked.':'تحمي قيودَك شاشةُ قفل هاتفك. ليس لتطبيق حبّة كلمة مرور خاصة، لذا أبقِ هاتفك مقفلًا.',
    'Children':'الأطفال',
    'Habba is made for adults who work with pharmacy stock. It is not meant for children.':'صُمّم حبّة للبالغين الذين يعملون في مخزون الصيدلية. وهو غير موجّه للأطفال.',
    'Changes to this policy':'التغييرات على هذه السياسة',
    'If this policy changes, the new text and its date are shown here.':'إذا تغيّرت هذه السياسة يظهر النص الجديد وتاريخه هنا.',
    'Contact':'التواصل',
    'Questions about privacy: {email}':'للأسئلة عن الخصوصية: {email}',
    'Last updated: {date}':'آخر تحديث: {date}',
    // Deleting and erasing
    'Delete':'حذف',
    'Delete card':'حذف البطاقة',
    'Erase all data':'مسح كل البيانات',
    'Delete entry {n}, {kind}':'حذف القيد {n}، {kind}',
    'Swipe an entry left to delete it.':'اسحب القيد إلى اليسار لحذفه.',
    'Swipe a card left to delete it.':'اسحب البطاقة إلى اليسار لحذفها.',
    'First check the entry that is not confirmed yet.':'تحقق أولًا من القيد الذي لم يتأكد حفظه.',
    'Could not delete.':'تعذّر الحذف.',
    'Could not erase.':'تعذّر المسح.',
    'Entries on this card: {n}. All are deleted, with its stock alerts.':'عدد القيود في هذه البطاقة: {n}. تُحذف كلها مع تنبيهاتها.',
    'This is all there is on the card, so the card goes too.':'لا يوجد غيره في البطاقة، لذلك تُحذف البطاقة أيضًا.',
    'Its reversal {n} is deleted too.':'يُحذف القيد العاكس {n} أيضًا.',
    'Entry {n} counts again.':'يعود القيد {n} إلى الحساب.',
    'The balance stays {q}.':'يبقى الرصيد {q}.',
    'The balance changes from {a} to {q}.':'يتغيّر الرصيد من {a} إلى {q}.',
    'Already marked as copied to paper. Correct the paper register too.':'سبق تعليمه كمنسوخ إلى الورق. صحّح السجل الورقي أيضًا.',
    'Later lines on paper change too: {x}. Correct them in the paper register.':'تتغيّر أسطر لاحقة مكتوبة على الورق أيضًا: {x}. صحّحها في السجل الورقي.',
    'The phone did not confirm the save. Check that it has free space, then tap Check and retry. Until it is saved, keep Habba open and write the entry on paper.':'لم يؤكد الهاتف الحفظ. تأكد من وجود مساحة فارغة ثم اضغط «تحقق وأعد المحاولة». وحتى يتم الحفظ أبقِ حبّة مفتوحًا واكتب القيد على الورق.',
    'The phone did not confirm it. Check that it has free space, then tap again.':'لم يؤكد الهاتف العملية. تأكد من وجود مساحة فارغة ثم اضغط مرة أخرى.',
    'Write the reason for the reversal.':'اكتب سبب العكس.',
    'Nothing can bring it back.':'لا يمكن استرجاعه بعد الحذف.',
    'Reverse cancels an entry but keeps a record.':'العكس يلغي أثر القيد ويبقيه في السجل.',
    'Delete this card?':'هل تريد حذف هذه البطاقة؟',
    'Delete this entry?':'هل تريد حذف هذا القيد؟',
    'Deleted: {x}.':'تم حذف: {x}.',
    'Erase all data?':'هل تريد مسح كل البيانات؟',
    'Every stock card, entry, paper mark, stock alert and unfinished count on this phone is deleted. Nothing can bring them back.':'تُحذف من هذا الهاتف كل البطاقات والقيود وعلامات الورق والتنبيهات والعد غير المكتمل. لا يمكن استرجاعها بعد ذلك.',
    'Cards: {a}. Entries: {b}.':'البطاقات: {a}. القيود: {b}.',
    'Export a copy first':'تصدير نسخة أولًا',
    'I understand that everything is deleted for good.':'أفهم أن كل شيء سيُحذف نهائيًا.',
    'Erase everything':'مسح كل شيء',
    'Everything was erased.':'تم مسح كل شيء.',
    'This card changed. Refresh and check again.':'تغيّرت هذه البطاقة. حدّث السجل وتحقق مرة أخرى.',
    'Later entries on this card need this stock. Delete the newer entries first, or delete the whole card.':'تعتمد قيود لاحقة في هذه البطاقة على هذه الكمية. احذف القيود الأحدث أولًا، أو احذف البطاقة كلها.',
    'Delete entries or start again':'حذف القيود أو البدء من جديد',
    'In {cards} or {history}, swipe a line to the left and tap {remove}.':'في {cards} أو {history}، اسحب السطر إلى اليسار ثم اضغط {remove}.',
    'Without swiping: open a card and tap {card}, or tap {remove} under an entry.':'من دون سحب: افتح البطاقة واضغط {card}، أو اضغط {remove} أسفل القيد.',
    'The later balances on the card are worked out again. An entry cannot be deleted while later entries still need its stock.':'يُعاد حساب الأرصدة اللاحقة في البطاقة. ولا يمكن حذف قيد ما دامت قيود لاحقة تعتمد على كميته.',
    'If you already copied it to paper, correct the paper register too.':'إذا سبق أن نسخته إلى الورق، فصحّح السجل الورقي أيضًا.',
    'To start from nothing, open the menu at the top of {ledger} and choose {erase}. Export a copy first if you may need it.':'للبدء من الصفر، افتح القائمة أعلى {ledger} واختر {erase}. صدّر نسخة أولًا إذا كنت قد تحتاجها.',
    'Nothing can bring deleted entries back.':'لا يمكن استرجاع القيود بعد حذفها.',
    'Correct a mistake':'تصحيح خطأ','A saved entry cannot be edited, but you can reverse it or delete it.':'لا يمكن تعديل القيد المحفوظ، لكن يمكنك عكسه أو حذفه.','In {history}, tap {reverse} on the wrong entry and write a reason. Its effect on the balance is cancelled.':'في {history} اضغط {reverse} على القيد الخاطئ واكتب السبب. يُلغى أثره على الرصيد.','Then enter the right one. Both stay in the history.':'ثم أدخل القيد الصحيح. يبقى القيدان في الحركات.',
    'Low stock and expiry dates':'المخزون المنخفض وتواريخ الانتهاء','Open a card and tap {limits}. Enter the minimum and the level for ordering again.':'افتح بطاقة واضغط {limits}. أدخل الحد الأدنى والمستوى الذي تعيد الطلب عنده.','Count these limits in tablets, pens or tubes, not in cartons.':'تُحسب هذه الحدود بالأقراص أو الأقلام أو الأنابيب وليس بالكراتين.','{ledger} shows the medicines that are low and the batches that expire soon.':'يعرض {ledger} الأدوية المنخفضة والتشغيلات التي تقترب من الانتهاء.','Expiry dates come from the deliveries and opening balances you entered. Always check the shelf too.':'تأتي تواريخ الانتهاء من التوريدات والأرصدة الافتتاحية التي أدخلتها. راجع الرف دائمًا أيضًا.',
    'Copy to paper':'النسخ إلى الورق','Every saved entry waits in {paper} until you write it in your paper register.':'ينتظر كل قيد محفوظ في {paper} حتى تكتبه في سجلك الورقي.','After writing it, tap {copied}. 10 seconds later the line is deleted from this phone. The balance stays.':'بعد كتابته اضغط {copied}. بعد 10 ثوانٍ يُحذف السطر من هذا الهاتف ويبقى الرصيد.','If you marked one by mistake, tap Undo straight away. After 10 seconds the line cannot be brought back.':'إذا علّمت سطرًا بالخطأ فاضغط «تراجع» فورًا. بعد 10 ثوانٍ لا يمكن استعادة السطر.',
    'Export or print':'التصدير أو الطباعة','Open the menu at the top of {ledger}.':'افتح القائمة أعلى {ledger}.','{csv} makes a file for Excel or Numbers. You choose where to save or send it.':'ينشئ {csv} ملفًا لبرنامج Excel أو Numbers. أنت تختار مكان حفظه أو إرساله.','{print} opens the print screen of your phone.':'يفتح {print} شاشة الطباعة في هاتفك.','Both use the entries on screen. Open one medicine first if you only want that one.':'يستخدم كلاهما القيود المعروضة. افتح دواءً واحدًا أولًا إذا أردته وحده.','An export cannot be loaded back into the app.':'لا يمكن إعادة تحميل الملف المُصدَّر إلى التطبيق.',
    'Language and appearance':'اللغة والمظهر','Open the menu at the top of {ledger} to choose English or Arabic, and light or dark.':'افتح القائمة أعلى {ledger} لاختيار العربية أو الإنجليزية، والمظهر الفاتح أو الداكن.','{system} follows your phone.':'خيار {system} يتبع إعدادات هاتفك.','Changing the language never changes your entries.':'تغيير اللغة لا يغيّر قيودك أبدًا.',
    'Do not rely on Habba alone':'لا تعتمد على حبّة وحده','Write every count and every balance in your paper register, on the same day. Habba helps you count. It does not replace the paper.':'اكتب كل عدّ وكل رصيد في سجلك الورقي في اليوم نفسه. حبّة يساعدك على العدّ ولا يحل محل الورق.','A phone or a browser can break, get lost or lose its data. Your entries here can then be gone for good.':'قد يتعطل الهاتف أو المتصفح أو يضيع أو يفقد بياناته. وعندها قد تختفي قيودك هنا نهائيًا.','If Habba and the paper do not agree, count the shelf again before you change anything.':'إذا اختلف حبّة عن الورق فأعد عدّ الرف قبل تغيير أي شيء.',
    'Where your entries are kept':'أين تُحفظ قيودك','Entries are kept on this phone only. Nothing is sent unless you export it. The backup that your phone makes by itself can include them.':'تُحفظ القيود على هذا الهاتف فقط. لا يُرسل أي شيء إلا إذا صدّرته. وقد تشملها النسخة الاحتياطية التي ينشئها هاتفك تلقائيًا.','Deleting the app deletes your entries, and the app has no backup yet. Keep your paper register up to date.':'حذف التطبيق يحذف قيودك، ولا توجد نسخة احتياطية في التطبيق بعد. حافظ على تحديث سجلك الورقي.','Never write patient details.':'لا تكتب بيانات المرضى أبدًا.',
    // Ledger rules (messages come from the shared ledger code)
    'An opening balance can only precede other movements.':'الرصيد الافتتاحي يُسجّل قبل أي حركة أخرى فقط.','Check the count.':'راجع الجرد.','Check expiry date.':'راجع تاريخ الانتهاء.','Choose a transaction.':'اختر نوع الحركة.','Choose an entry and give a reason.':'اختر قيدًا واكتب السبب.','Enter a medicine name, strength, dosage form and unit.':'أدخل اسم الدواء والتركيز والشكل الدوائي والوحدة.','Enter the actual strength on the pack.':'أدخل التركيز الفعلي المكتوب على العلبة.',
    'Entry unavailable or already reversed.':'القيد غير متاح أو سبق عكسه.','Invalid entry ID.':'رقم القيد غير صالح.','Medicine or strength changed. Select the correct stock card.':'تغيّر الدواء أو التركيز. اختر البطاقة الصحيحة.','Only a complete count can be compared with the stock card.':'يمكن تسجيل الجرد الكامل فقط.','Refresh the ledger.':'حدّث السجل.','The resulting balance is negative or too large.':'الرصيد الناتج سالب أو كبير جدًا.',
    'This balance changed. Refresh the ledger and check the new balance.':'تغيّر هذا الرصيد. حدّث السجل وراجع الرصيد الجديد.','This card changed. Refresh the ledger before posting.':'تغيّرت هذه البطاقة. حدّث السجل قبل التسجيل.','This item already has a stock card. Refresh and select it.':'لهذا الصنف بطاقة موجودة. حدّث السجل واخترها.',
    'Card not found.':'البطاقة غير موجودة.','Choose an entry.':'اختر قيدًا.','Entry not found.':'القيد غير موجود.','Invalid action ID.':'رقم الإجراء غير صالح.','Paper status changed. Refresh and check again.':'تغيّرت حالة الورق. حدّث وتحقق من جديد.','Select a card.':'اختر بطاقة.','This action was already used for another entry. Refresh before continuing.':'استُخدم هذا الإجراء لقيد آخر. حدّث قبل المتابعة.','Use whole numbers. Reorder level must be at least the minimum.':'استخدم أعدادًا صحيحة. يجب ألا يقل حد إعادة الطلب عن الحد الأدنى.',
    'Entry too long.':'القيد طويل جدًا.','Invalid page.':'صفحة غير صالحة.','This notebook was created by a newer version of the app.':'أُنشئ هذا الدفتر بإصدار أحدث من التطبيق.',
    // Terms and conditions of use
    'Terms and privacy':'الشروط والخصوصية','Habba is not a healthcare or medical application. It gives no medical advice, and it does not collect, store or process any patient data or health information.':'حبّة ليس تطبيقًا للرعاية الصحية ولا تطبيقًا طبيًا. لا يقدّم أي نصيحة طبية، ولا يجمع أي بيانات للمرضى أو معلومات صحية، ولا يخزّنها ولا يعالجها.','Terms and Conditions of Use':'شروط وأحكام الاستخدام','Terms and conditions':'الشروط والأحكام','Purpose and Scope':'الغرض والنطاق','Accept':'موافقة','Habba is a supplementary working tool designed to assist pharmacists in performing stock counts, calculating stock balances and facilitating routine stock reconciliation.':'حبّة أداة عمل مساعدة صُمّمت لمساعدة الصيادلة على جرد المخزون، وحساب أرصدته، وتسهيل مطابقته الدورية.','Regulatory compliance':'الامتثال التنظيمي','The use of Habba does not replace or supersede any government or local policies, procedures or regulatory requirements governing pharmaceutical stock management and documentation.':'لا يحلّ استخدام حبّة محلّ أي سياسات أو إجراءات أو متطلبات تنظيمية حكومية أو محلية تنظّم إدارة المخزون الدوائي وتوثيقه، ولا يتقدّم عليها.','Official documentation':'التوثيق الرسمي','All transactions must be documented in the designated official stock registers in accordance with applicable government and local policies and procedures.':'يجب توثيق جميع الحركات في سجلات المخزون الرسمية المعتمدة، وفقًا للسياسات والإجراءات الحكومية والمحلية المعمول بها.','Data privacy and confidentiality':'خصوصية البيانات وسريتها','No entered data are transmitted, shared with third parties or maintained by the application developer. Entries are stored temporarily on the user’s device.':'لا تُرسَل أي بيانات مُدخلة، ولا تُشارَك مع أي طرف ثالث، ولا يحتفظ بها مطوّر التطبيق. تُخزَّن القيود مؤقتًا على جهاز المستخدم.','Data retention':'الاحتفاظ بالبيانات','Individual entries are automatically deleted 10 seconds after being marked as transferred to the official stock register. Only the calculated stock balance remains on the device.':'تُحذف القيود الفردية تلقائيًا بعد 10 ثوانٍ من تعليمها كمنقولة إلى سجل المخزون الرسمي، ولا يبقى على الجهاز إلا رصيد المخزون المحسوب.','Data accuracy':'دقة البيانات','Pharmacists remain responsible for verifying all entries and reconciling calculated balances against physical stock and official records.':'يبقى الصيادلة مسؤولين عن التحقق من جميع القيود، ومطابقة الأرصدة المحسوبة مع المخزون الفعلي والسجلات الرسمية.','Data security':'أمن البيانات','Users are responsible for securing their devices against unauthorised access. Locally stored information may be permanently lost if the device or application data are lost, damaged or erased.':'المستخدمون مسؤولون عن حماية أجهزتهم من الوصول غير المصرّح به. وقد تُفقد المعلومات المخزّنة على الجهاز نهائيًا إذا فُقد الجهاز أو بيانات التطبيق، أو تلفت، أو مُسحت.','Professional accountability':'المسؤولية المهنية','Habba is provided solely as an operational aid, without warranty. To the extent permitted by law, the developer assumes no liability for inaccurate entries, data loss or decisions arising from its use.':'يُقدَّم حبّة بوصفه أداة تشغيلية مساعدة فقط، ودون أي ضمان. وفي الحدود التي يسمح بها القانون، لا يتحمّل المطوّر أي مسؤولية عن القيود غير الدقيقة، أو فقدان البيانات، أو القرارات الناتجة عن استخدامه.','I acknowledge that I have read and understood the above conditions and agree to use this tool in accordance with applicable government and local policies and procedures.':'أُقرّ بأنني قرأت الشروط أعلاه وفهمتها، وأوافق على استخدام هذه الأداة وفقًا للسياسات والإجراءات الحكومية والمحلية المعمول بها.',
    // Lines on paper leave the phone, and what Habba is and is not
    'Saved only on this phone. The paper register is the record.':'يُحفظ على هذا الهاتف فقط. السجل الورقي هو السجل المعتمد.','Mark a line only after you write it in the paper register. Copying, printing and exporting never mark a line. 10 seconds after you mark a line, it is deleted from this phone; the balance stays.':'علّم السطر فقط بعد كتابته في السجل الورقي. النسخ والطباعة والتصدير لا تعلّم أي سطر. بعد 10 ثوانٍ من تعليم السطر يُحذف من هذا الهاتف ويبقى الرصيد.','{n} marked as copied. It is deleted from this phone in 10 seconds.':'عُلّم السطر {n} كمنسوخ. سيُحذف من هذا الهاتف بعد 10 ثوانٍ.','1 line on paper was deleted from this phone. Balances unchanged.':'حُذف سطر واحد منسوخ على الورق من هذا الهاتف. الأرصدة لم تتغيّر.','{n} lines on paper were deleted from this phone. Balances unchanged.':'حُذفت الأسطر المنسوخة على الورق ({n}) من هذا الهاتف. الأرصدة لم تتغيّر.','Carried forward':'رصيد مُرحَّل','Balance carried forward. The earlier lines are on the paper register and were deleted from this phone.':'رصيد مُرحَّل. الأسطر السابقة موجودة في السجل الورقي وحُذفت من هذا الهاتف.','This line carries the balance forward from paper. To correct the balance, record a count.':'هذا السطر يرحّل الرصيد من الورق. لتصحيح الرصيد، سجّل عدًّا.','Lines you mark as copied to paper are deleted from the phone 10 seconds later. The balance of each card stays.':'الأسطر التي تعلّمها كمنسوخة إلى الورق تُحذف من الهاتف بعد 10 ثوانٍ، ويبقى رصيد كل بطاقة.'
  };
  // Dosage forms. Saved in English whichever language they were typed or chosen in.
  const forms={'Tablet':'قرص','Caplet':'كابليت','Injection pen':'قلم حقن','Cream':'كريم','Eye drops':'قطرة عين','Capsule':'كبسولة','Injection':'حقنة','Sachet':'كيس','Liquid':'سائل','Inhaler':'بخاخ استنشاق','Other':'أخرى','Own item':'صنف خاص','Ointment':'مرهم','Gel':'جل','Solution':'محلول','Suspension':'معلّق','Patch':'لصقة','Spray':'رذاذ','Eye ointment':'مرهم عين','Granules':'حبيبات'};
  // Counted nouns: one (also 0, 2 and 100), 3 to 10, 11 to 99.
  const nouns={tablet:['قرص','أقراص','قرصًا'],capsule:['كبسولة','كبسولات','كبسولة'],pen:['قلم','أقلام','قلمًا'],tube:['أنبوب','أنابيب','أنبوبًا'],drops:['عبوة قطرة','عبوات قطرة','عبوة قطرة'],
    unit:['قطعة','قطع','قطعة'],vial:['قارورة','قوارير','قارورة'],ampoule:['أمبولة','أمبولات','أمبولة'],sachet:['كيس','أكياس','كيسًا'],bottle:['زجاجة','زجاجات','زجاجة'],inhaler:['بخاخ','بخاخات','بخاخًا'],patch:['لصقة','لصقات','لصقة'],piece:['قطعة','قطع','قطعة'],box:['علبة','علب','علبة'],
    pack:['علبة','علب','علبة'],carton:['كرتون','كراتين','كرتونًا'],day:['يوم','أيام','يومًا']};
  // "عدد الأقراص": the unit as a named thing, not counted.
  const named={tablet:'الأقراص',capsule:'الكبسولات',pen:'الأقلام',tube:'الأنابيب',drops:'عبوات القطرة',unit:'القطع',vial:'القوارير',ampoule:'الأمبولات',sachet:'الأكياس',bottle:'الزجاجات',inhaler:'البخاخات',patch:'اللصقات',piece:'القطع',box:'العلب'};
  const months=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

  const unknown=new Set();
  function T(s,v){
    let out=s;
    if(ar){out=words[s];if(out===undefined){unknown.add(s);out=s}}
    return v?out.replace(/\{(\w+)\}/g,(m,k)=>k in v?v[k]:m):out;
  }
  // Invisible marks that keep a name, strength, number or sum in its own reading order inside
  // an Arabic sentence. Without them "−2" shows as "2−" and "10 mg" as "mg 10". Display only.
  const ltr=s=>ar?'\u2066'+s+'\u2069':String(s);
  const iso=s=>ar&&s!==''?'\u2068'+s+'\u2069':String(s);
  const plain=s=>String(s).replace(/[\u2066-\u2069]/g,'');
  const arabic=s=>/[\u0600-\u06FF]/.test(s);
  // On the English screen an Arabic name is set apart too, so the number after it stays in order.
  const english=s=>arabic(s)?'\u2068'+s+'\u2069':s;
  const product=(name,strength)=>!ar?english([name,strength].filter(Boolean).join(' ')):!strength?iso(name):arabic(name+strength)?iso(name)+' '+iso(strength):ltr(name+' '+strength);
  const ref=n=>ltr('#'+n);
  const change=(a,b)=>ar?'\u2067'+a+' ← '+b+'\u2069':a+' → '+b;
  function noun(k,n){
    const m=n===undefined?3:Math.abs(Number(typeof n==='bigint'?n%100n:n%100));
    return nouns[k][m>=3&&m<=10?1:m>=11?2:0];
  }
  const date=(iso8601,year=true)=>{const [y,m,d]=iso8601.split('-').map(Number);return d+' '+months[m-1]+(year?' '+y:'')};
  const bare=s=>String(s??'').normalize('NFKC').replace(/[\u064B-\u0652\u0640]/g,'').replace(/\s+/g,' ').trim().toLowerCase();
  const toEnglish=new Map(Object.entries(forms).map(([en,a])=>[bare(a),en]));
  const form=s=>ar?forms[Object.keys(forms).find(k=>k.toLowerCase()===bare(s))]??s:s;
  const formValue=s=>toEnglish.get(bare(s))??s;

  // The calculator's note is saved in English. Show its sentences in Arabic; anything
  // the person typed after them stays as typed.
  const unitWords={tablet:'tablet',tablets:'tablet',capsule:'capsule',capsules:'capsule',pen:'pen',pens:'pen',tube:'tube',tubes:'tube',item:'unit',items:'unit',vial:'vial',vials:'vial',ampoule:'ampoule',ampoules:'ampoule',sachet:'sachet',sachets:'sachet',bottle:'bottle',bottles:'bottle',inhaler:'inhaler',inhalers:'inhaler',patch:'patch',patches:'patch',piece:'piece',pieces:'piece',box:'box',boxes:'box'};
  const N='[\\d,]+',U='(?:'+Object.keys(unitWords).join('|')+')';
  // The first part (how it was packed) is left out when boxes were counted alone. Notes saved
  // before the packing menu begin "Shelf 4 × 6 × 20"; newer ones "4 rows × 6 columns × 20 layers".
  const sentence=new RegExp('(?:(?:Shelf (?<r>'+N+') × (?<c>'+N+') × (?<l>'+N+')|(?<rows>'+N+') rows? × (?<cols>'+N+') columns? × (?<layers>'+N+') layers?|(?<cartons>'+N+') cartons? of (?<per>'+N+')|(?<boxes>'+N+') boxes)'+
    '(?:, (?<gaps>'+N+') missing)?(?:, (?<extra>'+N+') extra)?(?:, (?<open>'+N+') open with (?<left>'+N+') (?<leftUnit>'+U+') left)?\\. )?'+
    '(?<full>'+N+')(?: (?:full )?packs? of (?<size>'+N+')| (?<unit>'+U+'))(?:, plus (?<loose>'+N+') loose)?\\.','g');
  const count=s=>Number(s.replace(/,/g,''));
  function note(s,kind){
    if(!ar)return s;
    return s.replace(sentence,(...args)=>{
      const {r,c,l,rows,cols,layers,cartons,per,boxes,gaps,extra,open,left,leftUnit,full,size,unit,loose}=args.at(-1);
      let out=r?'رف '+ltr(r+' × '+c+' × '+l):rows?'صفوف × أعمدة × طبقات '+ltr(rows+' × '+cols+' × '+layers):cartons?cartons+' '+noun('carton',count(cartons))+'، في كل كرتون '+per:boxes?boxes+' '+noun('pack',count(boxes)):'';
      if(gaps)out+='، الناقص '+gaps;
      if(extra)out+='، الإضافي '+extra;
      if(open)out+='، المفتوح '+open+' والمتبقي فيها '+left+' '+noun(kind||unitWords[leftUnit],count(left));
      out+=(out?'. ':'')+(size?full+' '+noun('pack',count(full))+(open?' ممتلئة':'')+'، حجم العلبة '+size:full+' '+noun(kind||unitWords[unit],count(full)));
      return out+(loose?'، إضافة إلى '+loose+' مفردة':'')+'.';
    }).replace(/(^|\| )#(\d+) /g,(m,a,n)=>a+ref(n)+' ').replace('Reassignment confirmed.','أُكّد نقل العد إلى هذا الصنف.');
  }
  // Messages with values in them, as sent by the ledger rules.
  const fields={name:'اسم الدواء',strength:'التركيز',form:'الشكل الدوائي',unit:'الوحدة',batch:'رقم التشغيلة',ref:'المرجع',note:'الملاحظة',expiry:'تاريخ الانتهاء'};
  const messages=[
    [/^Check (name|strength|form|unit|batch|ref|note|expiry)\.$/,(m,k)=>'راجع حقل '+fields[k]+'.'],
    [/^Entry #(\d+) was already saved for (.*) \((\d+) (\w+)\)\. Your edits were NOT saved\. Cancel and refresh before continuing\.$/,(m,n,item,q,u)=>'القيد '+ref(n)+' محفوظ مسبقًا للصنف '+iso(item)+' ('+q+' '+(nouns[u]?noun(u,Number(q)):u)+'). لم تُحفظ تعديلاتك. ألغِ وحدّث قبل المتابعة.'],
    [/^Entry #(\d+) was replaced by #(\d+)\. Delete entry #\d+ instead\.$/,(m,a,b)=>'حلّ القيد '+ref(b)+' محل القيد '+ref(a)+'. احذف القيد '+ref(a)+' بدلًا من ذلك.'],
    [/^Same batch and reference as receipt #(\d+)\. Check the earlier receipt before confirming\.$/,(m,n)=>'التشغيلة والمرجع مطابقان للوارد '+ref(n)+'. راجع الوارد السابق قبل التأكيد.']
  ];
  function error(s){
    s=String(s??'');
    if(!ar||!s||words[s])return s&&T(s);
    for(const [pattern,say] of messages)if(pattern.test(s))return s.replace(pattern,say);
    // A technical message from the phone itself: keep it, it may be needed to find the cause.
    return 'حدث خطأ: '+iso(s);
  }

  // Fixed text in the page. Runs after the page is read and before the app's scripts.
  function page(){
    if(!ar)return;
    document.title=T('Habba');
    const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),nodes=[];
    while(walk.nextNode())if(walk.currentNode.data.trim()&&!walk.currentNode.parentElement.closest('script,[translate=no]'))nodes.push(walk.currentNode);
    for(const n of nodes)n.data=n.data.replace(n.data.trim(),()=>T(n.data.trim()));
    for(const name of ['placeholder','aria-label'])for(const e of document.querySelectorAll('['+name+']'))e.setAttribute(name,T(e.getAttribute(name)));
  }
  if(typeof document!=='undefined'){
    const root=document.documentElement;
    root.lang=ar?'ar':'en-GB';root.dir=ar?'rtl':'ltr';
    if(document.readyState==='loading')document.addEventListener('readystatechange',page,{once:true});else page();
  }
  // The page is drawn again in the new language. Unfinished counts are already saved.
  function set(v){if(!choices.includes(v)||v===read())return;try{localStorage.setItem(key,v)}catch{}location.reload()}
  // Android can change the language of the app while it stays open. Follow it when the app is seen again, but never over an open form.
  if(typeof document!=='undefined'&&typeof addEventListener==='function'){
    const follow=()=>{if(!document.hidden&&read()==='system'&&(phone()==='ar')!==ar&&!document.querySelector('dialog[open]:not(#stockDialog)'))location.reload()};
    document.addEventListener('visibilitychange',follow);addEventListener('languagechange',follow);
  }
  return {T,sep:ar?'، ':', ',the:k=>named[k],iso,ltr,plain,product,ref,change,noun,date,form,formValue,note,error,set,words,forms,unknown,get ar(){return ar},get choice(){return read()},
    // For tests only: the app itself always reloads to change language.
    use(v){ar=v==='ar'}};
})();
