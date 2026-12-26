// Statuts d'une commande (lisible aussi par les pages du dashboard)
export const STATUTS = { payee: 'Payée', preparee: 'En préparation', expediee: 'Expédiée', livree: 'Livrée', annulee: 'Annulée' } as const
export type Statut = keyof typeof STATUTS
