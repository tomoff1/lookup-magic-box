import { Body, Container, Head, Heading, Html, Preview, Text, Button } from "@react-email/components";
import type { TemplateEntry } from "./registry";

function OwnAddressProof({ verificationUrl = "" }: { verificationUrl?: string }) {
  return <Html lang="fr"><Head /><Preview>Confirme ton adresse pour ton contrôle LookupDB</Preview><Body style={{ backgroundColor: "#ffffff", fontFamily: "Arial, sans-serif", color: "#191919" }}><Container style={{ padding: "32px 24px", maxWidth: "520px" }}><Heading>LookupDB</Heading><Text>Tu as demandé à vérifier ta propre adresse. Ce lien personnel expire dans 10 minutes.</Text><Button href={verificationUrl} style={{ backgroundColor: "#191919", color: "#ffffff", padding: "14px 20px", borderRadius: "6px" }}>Confirmer mon adresse</Button><Text>Si tu n’as pas fait cette demande, ignore ce message. Ne partage pas ce lien.</Text></Container></Body></Html>;
}
export const template = { component: OwnAddressProof, subject: "Confirme ton adresse — LookupDB", displayName: "Vérification personnelle", previewData: {} } satisfies TemplateEntry;