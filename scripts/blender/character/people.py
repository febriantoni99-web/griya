"""Daftar karakter. Menambah warga = menambah satu entri (lihat anatomy.DEFAULT dan anatomy.FACE untuk parameternya)."""

MALE = dict(hair=['belah_samping', 'pendek', 'peci'], top=['kaos', 'kemeja_batik'], bottom=['celana_panjang', 'celana_pendek', 'sarung'], shoes=['sandal_jepit', 'sepatu'])
FEMALE = dict(hair=['sebahu', 'sanggul', 'hijab'], top=['blus', 'kaos', 'tunik'], bottom=['rok', 'celana_panjang', 'sarung'], shoes=['sandal_jepit', 'sepatu'])

PEOPLE = {
    'warga_dewasa_pria': dict(
        name='Warga Dewasa Pria', tags=['pria', 'dewasa'], styles=MALE,
        body=dict(sex='m', height=1.70, head=1.05, limb=0.96),
        defaults=dict(hair='belah_samping', top='kaos', bottom='celana_panjang', shoes='sandal_jepit',
                      skin='#b5835f', hairColor='#2b211d', topColor='#3f7277', bottomColor='#4c4a45', shoesColor='#4a3426', headwear='#19181d')),
    'warga_dewasa_wanita': dict(
        name='Warga Dewasa Wanita', tags=['wanita', 'dewasa'], styles=FEMALE,
        body=dict(sex='f', height=1.58, shoulder=0.94, hip=1.0, head=1.04, hand=0.96, foot=0.95, bust=0.92,
                  face=dict(jaw=0.80, chin=0.95, cheek=0.97, nose_w=0.80, nose_l=0.94, lip=1.08, eye=1.18, brow=0.90, ear=0.88, round=0.3)),
        defaults=dict(hair='sebahu', top='blus', bottom='rok', shoes='sandal_jepit',
                      skin='#c4926e', hairColor='#2e2019', topColor='#b5563f', bottomColor='#46536b', shoesColor='#6a4630', headwear='#c9a79c')),
    'warga_lansia_pria': dict(
        name='Warga Lansia Pria', tags=['pria', 'lansia'],
        styles=dict(hair=['tipis', 'peci'], top=['kemeja_batik', 'kaos'], bottom=['sarung', 'celana_panjang'], shoes=['sandal_jepit', 'sepatu']),
        body=dict(sex='m', height=1.62, scale=0.955, shoulder=0.93, hip=0.95, waist=1.04, limb=0.84, head=1.06, hand=1.02, foot=1.0, belly=0.10, neck=0.90, hunch=1.0,
                  stoop=11, bend=1.0, walk=0.85, run=1.9, cadence=1.05,
                  face=dict(jaw=0.94, chin=1.03, cheek=1.02, nose_w=1.12, nose_l=1.16, lip=0.72, eye=0.90, lid=0.86, eye_tilt=-0.9, brow=1.25, ear=1.18, low=1.03, skull_w=0.98,
                            age=1.0, jowl=0.5, gaunt=1.0, smile=1.1, kumis=1.0)),
        defaults=dict(hair='tipis', top='kemeja_batik', bottom='sarung', shoes='sandal_jepit',
                      skin='#9c6b4a', hairColor='#b9b4ac', topColor='#8a6a45', bottomColor='#4d5a4c', shoesColor='#40332a', headwear='#1b1a1e', eye='#3d281b')),
    'warga_lansia_wanita': dict(
        name='Warga Lansia Wanita', tags=['wanita', 'lansia'],
        styles=dict(hair=['sanggul', 'hijab'], top=['kebaya', 'blus', 'kaos'], bottom=['sarung', 'rok'], shoes=['sandal_jepit', 'sepatu']),
        body=dict(sex='f', height=1.49, scale=0.875, shoulder=0.93, hip=1.06, waist=1.15, limb=0.95, head=1.05, hand=0.98, foot=0.98, belly=0.22, bust=0.80, neck=0.98, hunch=0.9,
                  stoop=10, bend=0.9, abd=7, walk=0.80, run=1.7, cadence=1.05,
                  face=dict(jaw=0.88, chin=0.94, cheek=1.0, nose_w=1.00, nose_l=1.05, lip=0.78, eye=0.98, lid=0.88, eye_tilt=-0.8, brow=0.75, ear=1.05, low=0.97, round=1.2,
                            age=1.0, jowl=0.8, smile=1.3)),
        defaults=dict(hair='sanggul', top='kebaya', bottom='sarung', shoes='sandal_jepit',
                      skin='#a97853', hairColor='#a39d96', topColor='#6d8a78', bottomColor='#6b4a37', shoesColor='#4a3426', headwear='#d8cfc0', eye='#3d281b')),
    'warga_paruhbaya_pria': dict(
        name='Warga Paruh Baya Pria', tags=['pria', 'paruh baya'],
        styles=dict(hair=['pendek', 'peci'], top=['kemeja', 'kaos'], bottom=['celana_panjang', 'sarung', 'celana_pendek'], shoes=['sandal_jepit', 'sepatu']),
        body=dict(sex='m', height=1.67, scale=0.975, shoulder=1.05, hip=1.07, waist=1.07, limb=1.08, head=1.07, hand=1.05, foot=1.02, belly=0.84, neck=1.14, hunch=0.25,
                  abd=5, walk=1.15, run=2.4,
                  face=dict(jaw=1.10, chin=0.98, cheek=1.02, nose_w=1.24, nose_l=1.02, lip=1.05, eye=0.92, lid=0.92, eye_tilt=0.0, brow=1.15, ear=1.05, skull_w=1.03, round=3.2,
                            age=0.45, jowl=0.8, smile=1.2, kumis=1.5)),
        defaults=dict(hair='pendek', top='kemeja', bottom='celana_panjang', shoes='sandal_jepit',
                      skin='#91603f', hairColor='#2a2523', topColor='#7d8c9a', bottomColor='#3b3a3d', shoesColor='#3b2c22', headwear='#19181d')),
    'warga_paruhbaya_wanita': dict(
        name='Warga Paruh Baya Wanita', tags=['wanita', 'paruh baya'],
        styles=dict(hair=['sanggul', 'hijab'], top=['daster', 'blus', 'tunik'], bottom=['celana_pendek', 'rok', 'celana_panjang'], shoes=['sandal_jepit', 'sepatu']),
        body=dict(sex='f', height=1.55, scale=0.905, shoulder=1.05, hip=1.17, waist=1.25, limb=1.17, head=1.05, hand=0.99, foot=0.97, belly=0.30, bust=1.12, neck=1.16,
                  abd=8, walk=1.10, run=2.2,
                  face=dict(jaw=0.98, chin=0.92, cheek=1.06, nose_w=1.02, nose_l=0.92, lip=1.16, eye=1.08, eye_tilt=0.6, brow=0.85, ear=0.92, low=0.98, skull_w=1.02, round=3.8,
                            age=0.25, jowl=0.6, smile=1.6)),
        defaults=dict(hair='sanggul', top='daster', bottom='celana_pendek', shoes='sandal_jepit',
                      skin='#b07d57', hairColor='#2b2220', topColor='#a8577a', bottomColor='#4a4450', shoesColor='#5a3a4a', headwear='#8fa39a')),
    'warga_remaja_pria': dict(
        name='Warga Remaja Pria', tags=['pria', 'remaja'],
        styles=dict(hair=['poni', 'pendek'], top=['kaos', 'kemeja'], bottom=['celana_panjang', 'celana_pendek', 'sarung'], shoes=['sepatu', 'sandal_jepit']),
        body=dict(sex='m', height=1.74, scale=1.035, shoulder=0.92, hip=0.89, waist=0.90, limb=0.82, head=0.99, hand=1.02, foot=1.03, neck=0.84, hunch=0.2,
                  walk=1.35, run=3.0,
                  face=dict(jaw=0.86, chin=0.95, cheek=0.95, nose_w=0.96, nose_l=0.95, lip=0.98, eye=1.10, eye_tilt=1.2, brow=0.80, ear=1.05, low=0.95, skull_w=0.98, smile=1.2)),
        defaults=dict(hair='poni', top='kaos', bottom='celana_panjang', shoes='sepatu',
                      skin='#b98a64', hairColor='#1f1a19', topColor='#c98f3a', bottomColor='#34435c', shoesColor='#2f3236', headwear='#19181d')),
    'warga_remaja_wanita': dict(
        name='Warga Remaja Wanita', tags=['wanita', 'remaja'],
        styles=dict(hair=['ekor_kuda', 'sebahu', 'hijab'], top=['kaos', 'blus', 'tunik'], bottom=['celana_panjang', 'rok'], shoes=['sepatu', 'sandal_jepit']),
        body=dict(sex='f', height=1.60, scale=0.945, shoulder=0.91, hip=0.90, waist=0.95, limb=0.88, head=1.02, hand=0.95, foot=0.95, bust=0.74, neck=0.92,
                  walk=1.3, run=2.8,
                  face=dict(jaw=0.74, chin=0.92, cheek=0.96, nose_w=0.86, nose_l=0.88, lip=1.02, eye=1.24, eye_tilt=1.5, brow=0.85, ear=0.86, low=0.92, round=0.8, smile=1.5)),
        defaults=dict(hair='ekor_kuda', top='kaos', bottom='celana_panjang', shoes='sepatu',
                      skin='#c79a74', hairColor='#2a1d18', topColor='#5f9ea0', bottomColor='#3f4a63', shoesColor='#d9d4cb', headwear='#b7566b')),
    'warga_anak_pria': dict(
        name='Warga Anak Laki-laki', tags=['pria', 'anak'],
        styles=dict(hair=['cepak', 'poni'], top=['seragam_sd', 'kaos'], bottom=['celana_sd', 'celana_pendek', 'celana_panjang'], shoes=['sepatu', 'sandal_jepit']),
        body=dict(sex='m', build='c', height=1.27, scale=0.715, shoulder=0.96, hip=0.95, limb=0.93, head=1.14, hand=0.98, foot=1.06, belly=0.06,
                  walk=1.0, run=2.1,
                  face=dict(jaw=0.80, chin=0.88, cheek=0.98, nose_w=0.88, nose_l=0.74, lip=0.86, eye=1.26, eye_tilt=0.8, brow=0.55, ear=1.02, low=0.86, round=2.2, mouth_w=0.90, smile=1.7, brow_z=.001)),
        defaults=dict(hair='cepak', top='seragam_sd', bottom='celana_sd', shoes='sepatu',
                      skin='#a9764f', hairColor='#211b19', topColor='#4f86b0', bottomColor='#4a4f5a', shoesColor='#1f2023', headwear='#19181d')),
    'warga_anak_wanita': dict(
        name='Warga Anak Perempuan', tags=['wanita', 'anak'],
        styles=dict(hair=['kuncir_dua', 'bob'], top=['seragam_sd', 'kaos', 'blus'], bottom=['rok_sd', 'rok', 'celana_panjang'], shoes=['sepatu', 'sandal_jepit']),
        body=dict(sex='f', build='c', height=1.24, scale=0.697, shoulder=0.92, hip=0.95, limb=0.98, head=1.14, hand=0.98, foot=1.04, belly=0.04,
                  walk=1.0, run=2.0,
                  face=dict(jaw=0.74, chin=0.85, cheek=0.99, nose_w=0.80, nose_l=0.70, lip=0.92, eye=1.36, eye_tilt=1.0, brow=0.70, ear=0.92, low=0.84, round=2.6, mouth_w=0.86, smile=1.8, brow_z=.0015)),
        defaults=dict(hair='kuncir_dua', top='seragam_sd', bottom='rok_sd', shoes='sepatu',
                      skin='#bd8c66', hairColor='#241b18', topColor='#d98a9a', bottomColor='#5b6f94', shoesColor='#1f2023', headwear='#b3282f')),
    'warga_pedagang': dict(
        name='Pedagang Keliling', tags=['pria', 'dewasa', 'pedagang'],
        styles=dict(hair=['pendek', 'peci'], top=['celemek', 'kaos', 'kemeja'], bottom=['celana_panjang', 'celana_pendek'], shoes=['sandal_jepit', 'sepatu']),
        body=dict(sex='m', height=1.64, scale=0.965, shoulder=1.08, hip=0.98, waist=1.04, limb=1.06, head=1.03, hand=1.08, foot=1.04, belly=0.14, neck=1.06,
                  abd=2, walk=1.3, run=2.7,
                  face=dict(jaw=1.14, chin=1.04, cheek=1.08, nose_w=1.16, nose_l=0.92, lip=1.12, eye=1.0, eye_tilt=1.4, brow=1.2, ear=0.96, low=0.97, skull_w=1.02, round=0.8, smile=1.8, age=0.25)),
        defaults=dict(hair='pendek', top='celemek', bottom='celana_panjang', shoes='sandal_jepit',
                      skin='#7f5236', hairColor='#1d1817', topColor='#d8d2c4', bottomColor='#5b5347', shoesColor='#2f2a26', headwear='#3f6b4f')),
}
