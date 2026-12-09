import { router } from 'expo-router';
import { FlatList, View } from 'react-native';
import { KartuMenu } from '../components/KartuMenu';
import { Atas, Kosong, Tombol } from '../components/ui';
import { useMenu } from '../store/menu';
import { useProfil } from '../store/profil';
import { C } from '../theme';

export default function Favorit() {
  const favorit = useProfil((s) => s.favorit);
  const menu = useMenu();
  const data = menu.filter((p) => favorit.includes(p.id));
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Atas judul="Menu favorit" />
      <FlatList
        data={data}
        numColumns={2}
        keyExtractor={(p) => p.id}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        ListEmptyComponent={
          <Kosong
            ikon="heart"
            judul="Belum ada favorit"
            teks="Ketuk ikon hati di menu untuk menyimpannya di sini."
            aksi={
              <View style={{ alignSelf: 'stretch' }}>
                <Tombol label="Lihat menu" onPress={() => router.replace('/menu')} />
              </View>
            }
          />
        }
        renderItem={({ item, index }) => <KartuMenu p={item} index={index} />}
      />
    </View>
  );
}
