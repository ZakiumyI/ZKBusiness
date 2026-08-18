import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { Reporte } from './Reporte';

@Entity({ name: 'empresa' })
export class Empresa {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ type: 'int' })
  rut!: number;

  @Column({ type: 'char', length: 1 })
  dv!: string;

  @Column({ name: 'razon_social', type: 'text' })
  razonSocial!: string;

  @Column({ type: 'text', nullable: true })
  sector!: string | null;

  @Column({ name: 'tiene_bloque_bancario', type: 'boolean' })
  tieneBloqueBancario!: boolean;

  @Column({ name: 'presentacion_resultado', type: 'text' })
  presentacionResultado!: string;

  @OneToMany(() => Reporte, (r) => r.empresa)
  reportes!: Reporte[];

  @Column({ name: 'es_banco', type: 'boolean', default: false })
  esBanco!: boolean;
}
