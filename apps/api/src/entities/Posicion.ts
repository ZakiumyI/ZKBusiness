import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity({ name: 'posicion' })
export class Posicion {
  @PrimaryColumn({ name: 'cartera_id', type: 'bigint' })
  carteraId!: string;

  @PrimaryColumn({ name: 'empresa_id', type: 'bigint' })
  empresaId!: string;

  @Column({ type: 'numeric', precision: 18, scale: 4 })
  cantidad!: string;

  @Column({ name: 'costo_total', type: 'numeric', precision: 18, scale: 2 })
  costoTotal!: string;
}
