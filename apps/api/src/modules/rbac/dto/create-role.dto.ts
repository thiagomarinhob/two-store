import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsArray,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class CreateRoleDto {
  @ApiProperty({ example: 'Operador' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ example: 'operador', description: 'Slug único no tenant' })
  @IsString()
  @Matches(/^[a-z0-9-]{3,}$/, {
    message: 'Slug inválido. Use apenas letras minúsculas, números e hífens (mín. 3 chars).',
  })
  slug!: string;

  @ApiPropertyOptional({ example: 'Perfil para operadores de loja' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: ['pdv:vender', 'estoque:visualizar'] })
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  permissionKeys!: string[];
}
