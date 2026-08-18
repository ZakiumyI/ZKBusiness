import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { Empresa } from './entities/Empresa';
import { Reporte } from './entities/Reporte';
import { Hecho } from './entities/Hecho';
import { Concepto } from './entities/Concepto';
import { Usuario } from './entities/Usuario';
import { FollowEmpresa } from './entities/FollowEmpresa';
import { FollowRubro } from './entities/FollowRubro';
import { Precio } from './entities/Precio';
import { Cartera } from './entities/Cartera';
import { Posicion } from './entities/Posicion';
import { Transaccion } from './entities/Transaccion';
import { Noticia } from './entities/Noticia';
import { NoticiaGuardada } from './entities/NoticiaGuardada';
import { EventoPuntaje } from './entities/EventoPuntaje';
import { PuntajeDiario } from './entities/PuntajeDiario';
import { Dividendo } from './entities/Dividendo';
import { Carpeta } from './entities/Carpeta';
import { Mision } from './entities/Mision';
import { MisionProgreso } from './entities/MisionProgreso';
import { Evento } from './entities/Evento';
import { EventoParticipacion } from './entities/EventoParticipacion';
import { EventoPrediccion } from './entities/EventoPrediccion';
import { ImpulsoRonda } from './entities/ImpulsoRonda';
import { ImpulsoApuesta } from './entities/ImpulsoApuesta';
import { ImpulsoSaldo } from './entities/ImpulsoSaldo';
import { IndicadorBanco } from './entities/IndicadorBanco';
import { ImpulsoMovimiento } from './entities/ImpulsoMovimiento';

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL ?? 'postgresql://zkb:zkb@localhost:5432/zkb',
  entities: [
    Empresa, Reporte, Hecho, Concepto, Usuario, FollowEmpresa, FollowRubro, Precio,
    Cartera, Posicion, Transaccion, Noticia, NoticiaGuardada, EventoPuntaje, PuntajeDiario, Dividendo, Carpeta, Mision, MisionProgreso, Evento, EventoParticipacion, EventoPrediccion, ImpulsoRonda, ImpulsoApuesta, ImpulsoSaldo, ImpulsoMovimiento, IndicadorBanco,
  ],
  synchronize: false,
  logging: false,
});
