import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'transaccion' })
export class Transaccion {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'cartera_id', type: 'bigint' })
  carteraId!: string;

  @Column({ name: 'empresa_id', type: 'bigint' })
  empresaId!: string;

  @Column({ type: 'text' })
  tipo!: 'compra' | 'venta';

  @Column({ type: 'numeric', precision: 18, scale: 4 })
  cantidad!: string;

  @Column({ type: 'numeric', precision: 18, scale: 4 })
  precio!: string;

  @Column({ type: 'numeric', precision: 18, scale: 2 })
  monto!: string;

  @Column({ type: 'date' })
  fecha!: string;
}
