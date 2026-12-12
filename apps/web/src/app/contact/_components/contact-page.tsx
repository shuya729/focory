import { ChevronRightIcon } from "lucide-react";

import { ContactForm } from "@/app/contact/_components/contact-form";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto grid max-w-7xl gap-8 px-6 pt-8 pb-10 sm:px-8 sm:pt-12 sm:pb-16 lg:grid-cols-[23.75rem_35rem] lg:justify-center lg:gap-16 lg:px-16 lg:pt-16 lg:pb-20">
        <section className="flex flex-col items-center gap-5 text-center lg:items-start lg:gap-6 lg:text-left">
          <div className="flex flex-col gap-3">
            <h1 className="font-bold text-2xl text-foreground leading-tight tracking-normal sm:text-4xl">
              お問い合わせ
            </h1>
            <p className="max-w-[24rem] text-base text-foreground/75 leading-[1.8] sm:text-lg">
              ご意見・ご要望・不具合の報告など、どんなことでもお寄せください。
            </p>
          </div>

          <details className="group w-full max-w-[24rem] text-left">
            <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-md font-medium text-foreground text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:text-base [&::-webkit-details-marker]:hidden">
              <ChevronRightIcon
                aria-hidden="true"
                className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-90"
              />
              アカウントの削除について
            </summary>
            <div className="flex flex-col gap-3 pt-3 pl-5.5 text-foreground/75 text-sm leading-[1.8]">
              <p>
                サインインしたアカウントは、アプリの「設定」→「アカウントを削除」から削除できます。アプリを利用できない場合は、このフォームの「お問い合わせ内容」に、削除を希望することと、サインインに使った
                Apple または Google のメールアドレスを書いて送信してください。
              </p>
              <p>
                削除するデータ：アカウント情報（メールアドレス、氏名、プロフィール画像の
                URL）、サーバー上の集中記録、AI
                メッセージの生成履歴、セッション情報、プッシュ通知トークン
              </p>
              <p>
                削除しないデータ：お問い合わせ内容は、対応の記録として残ります。削除を希望する場合は、その旨も書いてください。サーバーの通信ログは、保存期間が過ぎると自動で消えます。
              </p>
            </div>
          </details>
        </section>

        <ContactForm />
      </main>
      <SiteFooter />
    </div>
  );
}
