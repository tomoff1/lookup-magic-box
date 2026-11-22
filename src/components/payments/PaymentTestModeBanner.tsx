const clientToken = import.meta.env["VITE_PAYMENTS_CLIENT_TOKEN"] as string | undefined;

export function PaymentTestModeBanner() {
  if (!clientToken) {
    return (
      <div className="w-full border-b border-destructive/40 bg-destructive/15 px-4 py-2 text-center text-xs text-destructive">
        Le paiement par carte en mode réel n'est pas encore activé. Finalise la configuration dans l'onglet Paiements.
      </div>
    );
  }
  if (clientToken.startsWith("pk_test_")) {
    return (
      <div className="w-full border-b border-warning/40 bg-warning/10 px-4 py-2 text-center text-xs text-warning">
        Mode test actif pour les paiements par carte dans l'aperçu (aucun vrai débit).{" "}
        <a
          href="https://docs.lovable.dev/features/payments#test-and-live-environments"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold underline"
        >
          En savoir plus
        </a>
      </div>
    );
  }
  return null;
}