import DiamondJourney from "@/components/DiamondJourney";
import Footer from "@/components/Footer";
import Hero from "@/components/Hero";
import Navbar from "@/components/Navbar";
import { Collections, Craftsmanship, FinalReveal, Philosophy, Solitaire, Story } from "@/components/Sections";
import CollectionDialog from "@/components/ui/CollectionDialog";
import EnquiryDialog from "@/components/ui/EnquiryDialog";
import Motion from "@/components/ui/Motion";

export default function Home() {
  return (
    <>
      <a href="#story" className="skip-link">
        Skip to content
      </a>
      <Navbar />
      <main>
        <Hero />
        <DiamondJourney />
        <Motion>
          <Story />
          <Collections />
          <Solitaire />
          <Craftsmanship />
          <Philosophy />
          <FinalReveal />
        </Motion>
      </main>
      <Footer />
      <CollectionDialog />
      <EnquiryDialog />
    </>
  );
}
