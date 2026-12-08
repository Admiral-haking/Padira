'use client';

import { useState } from 'react';
import { Heart } from 'lucide-react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

const PACKS = ['۱۰۰ گرم', '۲۵۰ گرم', '۵۰۰ گرم', '۱ کیلوگرم'];

const SIMILAR_ITEMS = [
  {
    name: 'پودر کاکائو هلندی',
    price: '۲۴۹٬۰۰۰ تومان',
    image: '/posters/padira-category-materials.svg',
    detail: 'مناسب برای کیک، دسر و گاناش',
  },
  {
    name: 'قالب کمربندی کیک',
    price: '۴۹۵٬۰۰۰ تومان',
    image: '/posters/padira-category-tools.svg',
    detail: 'بدنهٔ مقاوم برای پخت یکنواخت',
  },
];

export default function SimpleProductDetails01() {
  const [selectedPack, setSelectedPack] = useState('۲۵۰ گرم');
  const [isFavorite, setIsFavorite] = useState(false);

  return (
    <section className="bg-background py-16 text-foreground">
      <div className="container mx-auto px-4">
        <div className="mb-16 grid grid-cols-1 items-start gap-x-8 gap-y-10 md:grid-cols-2">
          <div className="bg-muted/30 h-full max-h-[32rem] w-full overflow-hidden rounded-xl border">
            <img
              alt="پودر کاکائو و مواد اولیه قنادی"
              src="/posters/padira-category-materials.svg"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="md:p-2">
            <p className="text-muted-foreground mb-2 text-sm">مواد اولیه · پودرها</p>
            <h1 className="text-3xl font-bold">پودر کاکائو خالص</h1>
            <p className="text-primary my-4 text-3xl font-bold">۲۴۹٬۰۰۰ تومان</p>
            <p className="text-muted-foreground leading-relaxed [text-wrap:_balance]">
              پودر کاکائوی خوش‌رنگ و معطر برای کیک، براونی، دسر و گاناش؛ انتخابی کاربردی برای
              دستورهای روزمرهٔ خانه و کارگاه.
            </p>

            <div className="my-6 flex items-center gap-2">
              <div className="flex" aria-label="امتیاز ۴ از ۵">
                {[1, 2, 3, 4].map((star) => (
                  <span key={star} className="text-xl text-amber-500" aria-hidden>
                    ★
                  </span>
                ))}
                <span className="text-xl text-muted-foreground" aria-hidden>
                  ★
                </span>
              </div>
              <p className="text-sm font-semibold">۱۲ نظر خریداران</p>
            </div>

            <div className="mb-6">
              <h2 className="mb-3 text-lg font-semibold">وزن بسته</h2>
              <div className="flex flex-wrap gap-2">
                {PACKS.map((pack) => (
                  <Button
                    key={pack}
                    variant={selectedPack === pack ? 'default' : 'outline'}
                    size="sm"
                    className="min-w-[5.5rem]"
                    onClick={() => setSelectedPack(pack)}
                  >
                    {pack}
                  </Button>
                ))}
              </div>
            </div>

            <div className="mt-8 flex items-center gap-3">
              <Button className="w-full max-w-sm" size="lg">
                افزودن به سبد
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label={isFavorite ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}
                className={`h-11 w-11 ${isFavorite ? 'text-red-500 hover:text-red-600' : 'text-muted-foreground hover:text-red-500'}`}
                onClick={() => setIsFavorite(!isFavorite)}
              >
                <Heart className={`h-5 w-5 ${isFavorite ? 'fill-current' : ''}`} />
              </Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div>
            <h2 className="mb-6 text-2xl font-bold">راهنمای محصول</h2>
            <Accordion type="single" collapsible defaultValue="description" className="w-full">
              <AccordionItem value="description">
                <AccordionTrigger className="text-base font-semibold">
                  توضیحات و کاربرد
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed">
                  برای تهیهٔ کیک شکلاتی، براونی، کرم و دسر مناسب است. مقدار مصرف را بر اساس دستور
                  انتخاب کنید و پودر را در جای خشک، خنک و دور از نور مستقیم نگه دارید.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="delivery">
                <AccordionTrigger className="text-base font-semibold">
                  ارسال و نگهداری
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed">
                  بسته پس از ثبت سفارش طبق روش ارسال انتخابی آماده می‌شود. برای حفظ رایحه و کیفیت،
                  درِ بسته را بعد از هر بار مصرف کاملاً ببندید.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="contact" className="border-b-0">
                <AccordionTrigger className="text-base font-semibold">
                  پرسش از پادیرا
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed">
                  اگر دربارهٔ مقدار مصرف، بسته‌بندی یا انتخاب ابزار مناسب سؤال دارید، پشتیبانی
                  پادیرا آمادهٔ راهنمایی شماست.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>

          <div>
            <h2 className="mb-6 text-2xl font-bold">محصولات مرتبط</h2>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              {SIMILAR_ITEMS.map((item) => (
                <Card
                  key={item.name}
                  className="group cursor-pointer overflow-hidden py-0 transition-shadow hover:shadow-lg"
                >
                  <CardContent className="p-0">
                    <div className="bg-muted aspect-square overflow-hidden">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-4">
                      <h3 className="font-semibold">{item.name}</h3>
                      <p className="mt-2 text-lg font-bold">{item.price}</p>
                      <p className="text-muted-foreground mt-2 text-sm">{item.detail}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
