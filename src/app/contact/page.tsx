import type { Metadata } from "next";
import { ContactForm } from "@/components/contact-form";
import { WhatsAppButton } from "@/components/whatsapp-button";

export const metadata: Metadata = {
  title: "Contact",
  description: "Tell Plotline Studio about your plot and your project. An architect replies within two working days.",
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
        <div className="mt-6"><WhatsAppButton message="Hello Plotline Studio, I would like to talk about my plot." label="Prefer WhatsApp? Message us" /></div>
      </div>
      <ContactForm />
    </div>
  );
}
