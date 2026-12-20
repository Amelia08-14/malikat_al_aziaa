// Textes des pages d'information (AR / EN).
// ⚠️ Politique de livraison/retour, CGV et confidentialité : textes de départ
// à faire valider par la cliente (délais, conditions d'échange, mentions légales).

export interface InfoPage {
  title: string;
  intro?: string;
  sections: Array<{ heading: string; body: string[] }>;
}

type Pages = Record<"shipping-returns" | "contact" | "terms" | "privacy", Record<"ar" | "en", InfoPage>>;

export const INFO_PAGES: Pages = {
  "shipping-returns": {
    ar: {
      title: "التوصيل والاسترجاع",
      sections: [
        {
          heading: "التوصيل",
          body: [
            "نوصل لكل الإمارات السبع. رسوم التوصيل والمدة تظهر لج في صفحة الدفع بعد ما تختارين الإمارة.",
            "كل الطلبات تنرسل بتغليف سري، بدون أي اسم أو صورة منتج على الكرتون.",
          ],
        },
        {
          heading: "التبديل والاسترجاع",
          body: [
            "لأسباب صحية، المشدات ما تنرد إذا انلبست أو انفتح تغليفها الداخلي.",
            "إذا وصلج مقاس غلط أو منتج فيه عيب، كلمينا واتساب خلال 3 أيام من الاستلام ونبدله لج.",
          ],
        },
      ],
    },
    en: {
      title: "Shipping & returns",
      sections: [
        {
          heading: "Delivery",
          body: [
            "We deliver to all seven emirates. Delivery fees and times are shown at checkout once you choose your emirate.",
            "Every order ships in discreet packaging, with no name or product image on the box.",
          ],
        },
        {
          heading: "Exchanges & returns",
          body: [
            "For hygiene reasons, shapewear cannot be returned once worn or if the inner packaging has been opened.",
            "If you received the wrong size or a faulty item, message us on WhatsApp within 3 days of delivery and we'll exchange it.",
          ],
        },
      ],
    },
  },
  contact: {
    ar: {
      title: "تواصلي معنا",
      intro: "أسرع طريقة توصلين لنا هي الواتساب. نرد عليج خلال ساعات العمل.",
      sections: [],
    },
    en: {
      title: "Contact us",
      intro: "The fastest way to reach us is WhatsApp. We reply during working hours.",
      sections: [],
    },
  },
  terms: {
    ar: {
      title: "الشروط والأحكام",
      sections: [
        { heading: "الأسعار", body: ["كل الأسعار بالدرهم الإماراتي وشاملة ضريبة القيمة المضافة 5٪."] },
        { heading: "الطلب والدفع", body: ["يتأكد الطلب بعد نجاح الدفع. الدفع يتم بشكل آمن عن طريق Stripe، وما نحتفظ ببيانات بطاقتج."] },
        { heading: "التوفر", body: ["في حال نفاد منتج بعد الطلب، نتواصل معاج ونرجع لج المبلغ كامل."] },
      ],
    },
    en: {
      title: "Terms & conditions",
      sections: [
        { heading: "Prices", body: ["All prices are in UAE dirhams and include 5% VAT."] },
        { heading: "Orders & payment", body: ["Your order is confirmed once payment succeeds. Payments are processed securely by Stripe; we never store your card details."] },
        { heading: "Availability", body: ["If an item sells out after you order, we'll contact you and refund you in full."] },
      ],
    },
  },
  privacy: {
    ar: {
      title: "سياسة الخصوصية",
      sections: [
        { heading: "البيانات اللي نجمعها", body: ["الاسم، البريد، رقم الجوال، عنوان التوصيل، وطولج ووزنج إذا دخلتيها لحساب المقاس."] },
        { heading: "استخدامها", body: ["نستخدمها بس لتجهيز طلبج وتوصيله واقتراح مقاسج. ما نبيع ولا نشارك بياناتج مع أي طرف ثاني غير شركة التوصيل ومزود الدفع."] },
        { heading: "حقوقج", body: ["تقدرين تطلبين تعديل أو حذف بياناتج في أي وقت عن طريق الواتساب أو البريد."] },
      ],
    },
    en: {
      title: "Privacy policy",
      sections: [
        { heading: "What we collect", body: ["Your name, email, mobile number, delivery address, and your height and weight if you enter them to find your size."] },
        { heading: "How we use it", body: ["Only to prepare and deliver your order and recommend your size. We never sell or share your data with anyone other than our delivery partner and payment provider."] },
        { heading: "Your rights", body: ["You can ask us to update or delete your data at any time via WhatsApp or email."] },
      ],
    },
  },
};
