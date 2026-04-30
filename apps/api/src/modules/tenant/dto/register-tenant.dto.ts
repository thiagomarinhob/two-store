import { IsEmail, IsString, IsUUID, Matches, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterTenantDto {
  @ApiProperty({ example: 'Minha Loja' })
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({ example: 'minha-loja', description: 'Subdomínio único: [a-z0-9-] min 3 chars' })
  @IsString()
  @Matches(/^[a-z0-9-]{3,}$/, { message: 'Slug inválido. Use apenas letras minúsculas, números e hífens (mín. 3 chars).' })
  slug!: string;

  @ApiProperty({ example: 'admin@minhaloja.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiProperty({ description: 'ID do plano escolhido' })
  @IsUUID()
  planId!: string;
}
