import { createFileRoute } from "@tanstack/react-router";
import { JustificationsPortal } from "@/components/JustificationsPortal";
export const Route=createFileRoute("/dashboard/justification-review")({component:ReviewPage,head:()=>({meta:[{title:"مراجعة التبريرات — إداروم"},{name:"description",content:"المراجعة الإدارية للتبريرات الرقمية والشروط المطلوبة في إداروم."},{property:"og:title",content:"مراجعة التبريرات — إداروم"},{property:"og:description",content:"القبول والرفض وطلب الوثائق الأصلية بشكل موثق."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary"},{name:"robots",content:"noindex"}]})});
function ReviewPage(){return <JustificationsPortal management/>;}
