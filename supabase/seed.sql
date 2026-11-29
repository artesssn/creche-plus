-- Creche+ · dados iniciais fictícios (6 creches em Boa Vista/RR com turmas)
-- Rode depois do schema.sql. Os nomes são fictícios; troque pelos dados reais da rede.

insert into public.creches (id, nome, bairro, endereco, telefone, email, lat, lng, horario_manha, horario_tarde, sobre, cor) values
 ('11111111-0000-4000-8000-000000000001', 'Creche Sol Nascente', 'Centro', 'Av. Jaime Brasil, 1200', '(95) 3200-1001', 'solnascente@creche.exemplo', 2.8197, -60.6733, '7:00 às 11:30', '13:00 às 17:30', 'Berçário ao Maternal II, com parquinho coberto e horta.', '#F2A93B'),
 ('11111111-0000-4000-8000-000000000002', 'Creche Pequenos Passos', 'Mecejana', 'Rua Coronel Pinto, 455', '(95) 3200-1002', 'pequenospassos@creche.exemplo', 2.8105, -60.6870, '7:00 às 11:30', '13:00 às 17:30', 'Turmas reduzidas e período integral no Maternal.', '#E8574A'),
 ('11111111-0000-4000-8000-000000000003', 'Creche Arco-Íris', 'São Vicente', 'Rua das Acácias, 88', '(95) 3200-1003', 'arcoiris@creche.exemplo', 2.8031, -60.6712, '7:00 às 11:00', '13:00 às 17:00', 'Espaço amplo com brinquedoteca e sala de leitura.', '#7B5CE6'),
 ('11111111-0000-4000-8000-000000000004', 'Creche Casinha Feliz', 'Caimbé', 'Av. Ataíde Teive, 3100', '(95) 3200-1004', 'casinhafeliz@creche.exemplo', 2.8302, -60.7015, '7:00 às 11:30', '13:00 às 17:30', 'Atende do Berçário ao Pré I.', '#2FA37A'),
 ('11111111-0000-4000-8000-000000000005', 'Creche Mundo Encantado', 'Pricumã', 'Rua Pedro Rodrigues, 210', '(95) 3200-1005', 'mundoencantado@creche.exemplo', 2.8195, -60.7108, '7:00 às 11:30', '13:00 às 18:00', 'Alimentação acompanhada por nutricionista.', '#3E8DE0'),
 ('11111111-0000-4000-8000-000000000006', 'Creche Jardim das Flores', 'Cinturão Verde', 'Rua Amazonas, 77', '(95) 3200-1006', 'jardimflores@creche.exemplo', 2.8420, -60.6905, '7:00 às 11:30', '13:00 às 17:30', 'Atividades ao ar livre todos os dias.', '#D9477E');

-- Turmas: Berçário (0–17 meses), Maternal I (18–35), Maternal II (36–47), Pré I (48–59)
insert into public.turmas (creche_id, nome, idade_min_meses, idade_max_meses, turno, capacidade)
select c.id, t.nome, t.mi, t.ma, t.turno::public.turno, t.cap
from public.creches c
cross join (values
  ('Berçário',    0, 17, 'integral', 12),
  ('Maternal I', 18, 35, 'manha',    18),
  ('Maternal I', 18, 35, 'tarde',    18),
  ('Maternal II',36, 47, 'manha',    20),
  ('Maternal II',36, 47, 'tarde',    20),
  ('Pré I',      48, 59, 'manha',    22)
) as t(nome, mi, ma, turno, cap)
where c.id <> '11111111-0000-4000-8000-000000000003' or t.nome <> 'Pré I';
