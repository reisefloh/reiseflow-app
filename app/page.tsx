import { AppIntro } from "@/components/AppIntro";
import { HomeRedirect } from "@/components/HomeRedirect";

export default function Home() {
  return (
    <>
      <HomeRedirect />
      <AppIntro cta />
    </>
  );
}
