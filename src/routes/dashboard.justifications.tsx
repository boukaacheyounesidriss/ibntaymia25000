import { createFileRoute } from "@tanstack/react-router";
import { JustificationsPortal } from "@/components/JustificationsPortal";
export const Route=createFileRoute("/dashboard/justifications")({component:JustificationsPage,head:()=>({meta:[{title:"التبريرات الرقمية — إداروم"},{name:"description",content:"إرسال وثائق الغياب ومتابعة قرار الإدارة في إداروم."},{property:"og:title",content:"التبريرات الرقمية — إداروم"},{property:"og:description",content:"متابعة التبريرات والوثائق الخاصة بالتلميذ."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary"},{name:"robots",content:"noindex"}]})});
function JustificationsPage(){return <JustificationsPortal/>;}
