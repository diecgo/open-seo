import {
  ArrowsDownUpIcon,
  ChartLineIcon,
  TargetIcon,
} from "@phosphor-icons/react";
import { GoogleConnectionCard } from "@/client/features/integrations/GoogleConnectionCard";

const FEATURES = [
  {
    icon: ChartLineIcon,
    title: "Rendimiento",
    text: "Clics, impresiones, CTR y posición media por día.",
  },
  {
    icon: ArrowsDownUpIcon,
    title: "Qué ha cambiado",
    text: "Las consultas y páginas que más clics han ganado o perdido.",
  },
  {
    icon: TargetIcon,
    title: "Oportunidades",
    text: "Consultas en las que estás entre la posición 5 y la 20, con la página que conviene mejorar.",
  },
];

/**
 * Before Search Console is connected: the connection, centred (link a Google
 * account, then choose a property), over what this page will show.
 */
export function ConnectSearchConsole({ projectId }: { projectId: string }) {
  return (
    <GoogleConnectionCard
      provider="gsc"
      projectId={projectId}
      start
      footer={
        <ul className="sp-start-features" aria-label="Qué verás aquí">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Icon aria-hidden />
              <b>{title}</b>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      }
    />
  );
}
