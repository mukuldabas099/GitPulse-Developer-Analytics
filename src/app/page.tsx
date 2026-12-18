import { auth } from "@/auth";
import { DashboardApp } from "@/components/dashboard";
import { getDashboardData } from "@/lib/dashboard";

export default async function Home() {
  const session = await auth();
  const data = session?.user?.id
    ? await getDashboardData(session.user.id)
    : null;

  return (
    <DashboardApp
      data={data}
      isSignedIn={Boolean(session?.user?.id)}
      aiEnabled={Boolean(process.env.OPENAI_API_KEY)}
    />
  );
}
