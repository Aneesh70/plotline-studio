import type { Metadata } from "next";
import { ContactForm } from "@/components/contact-form";
import { WhatsAppButton } from "@/components/whatsapp-button";

export const metadata: Metadata = {
  title: "Contact",
  description: "Tell Space Designers about your plot and your project. An architect replies within two working days.",
};

export default function Contact() {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-14 lg:grid-cols-[1fr_1.2fr]">
      <div>
        <p className="font-mono text-[13px] tracking-[0.12em] text-muted-foreground">CONTACT</p>
        <h1 className="mt-3 text-balance text-5xl font-semibold leading-tight">Got a plot and an idea? Tell us about it.</h1>
        <p className="mt-5 max-w-md text-lg text-muted-foreground">
          Share your plot size, city and what you would like to build. An architect will reply within two working days.
        </p>
        <p className="mt-4 font-mono text-sm text-muted-foreground">Office hours: Monday to Saturday, 8:00 AM to 9:00 PM</p>
        <div className="mt-6"><WhatsAppButton message="Hello Space Designers, I would like to talk about my plot." label="Prefer WhatsApp? Message us" /></div>
      </div>
      <ContactForm />
    </div>
  );
}
