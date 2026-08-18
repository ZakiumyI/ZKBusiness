import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity({ name: 'usuario' })
export class Usuario {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ type: 'text' })
  email!: string;

  @Column({ name: 'password_hash', type: 'text' })
  passwordHash!: string;

  @Column({ type: 'text', nullable: true })
  nombre!: string | null;

  @Column({ type: 'text', nullable: true })
  apodo!: string | null;

  @Column({ type: 'text', nullable: true })
  icono!: string | null;

  @Column({ type: 'int', nullable: true })
  edad!: number | null;

  @Column({ type: 'text', nullable: true })
  apellido!: string | null;

  @Column({ type: 'text', nullable: true })
  pais!: string | null;

  @Column({ name: 'fecha_nacimiento', type: 'date', nullable: true })
  fechaNacimiento!: string | null;

  @Column({ type: 'text', nullable: true })
  rol!: string | null;

  @Column({ type: 'text', nullable: true })
  conocimiento!: string | null;

  @Column({ name: 'ultimo_login', type: 'timestamptz', nullable: true })
  ultimoLogin!: string | null;

  @Column({ name: 'creado_en', type: 'timestamptz' })
  creadoEn!: string;
}
