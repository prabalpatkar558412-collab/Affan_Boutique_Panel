import { useState } from 'react';
import { View,ScrollView } from 'react-native';
import type { Href } from 'expo-router';
import { Page } from '../components/page';
import { HeroBanner } from '../components/hero-banner';
import { CollectionBanner } from '../components/collection-banner';
import { CategoryShortcut,ProductGrid } from '../components/catalog';
import { Body,Heading,LoadingSkeleton,ErrorState } from '../components/ui';
import { useProducts,useCategories } from '../hooks/use-catalog';
import { useStorefrontContent } from './content';
export function RemoteHome(){
 const catalog=useProducts(),categories=useCategories(),content=useStorefrontContent();const [viewport,setViewport]=useState({offset:0,height:0});
 const refresh=()=>Promise.all([catalog.refetch(),categories.refetch(),content.refetch()]);
 if(catalog.isPending||categories.isPending||content.isPending)return <Page><LoadingSkeleton/></Page>;
 if(catalog.isError||categories.isError||content.isError)return <Page><ErrorState retry={()=>{void refresh();}}/></Page>;
 const data=content.data;if(!data)return null;
 const sections=data.sections.length?data.sections:[{name:'All pieces',section_type:'products',description:'',product_ids:[]}];
 return <Page refreshing={catalog.isRefetching||content.isRefetching} onRefresh={()=>{void refresh();}} onScroll={({nativeEvent})=>setViewport({offset:nativeEvent.contentOffset.y,height:nativeEvent.layoutMeasurement.height})}>
 {data.announcements.map((a,i)=><Body key={i}>{a.name}</Body>)}
 {data.hero.length>0&&<HeroBanner configuredSlides={data.hero.map(b=>({eyebrow:b.name,title:b.heading,cta:b.cta||'Explore',collection:'',destination:b.destination as Href,source:{uri:b.image}}))}/>}
 <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:16,padding:16}}>{categories.data.map(c=><CategoryShortcut key={c.id} category={c}/>)}</ScrollView>
 {sections.map((section,index)=>{const selected=(catalog.data||[]).filter(p=>section.product_ids?.length?section.product_ids.includes(p.id):section.section_type==='new_arrivals'?p.collections.includes('new'):true);const banner=section.section_type==='promotion'?data.promotion[0]:null;return <View key={index} style={{padding:16,gap:14}}>{banner?<CollectionBanner campaign={{image:{uri:banner.image},imageDescription:banner.name,label:banner.name,title:banner.heading,description:banner.description||'',cta:banner.cta||'Explore',destination:(banner.destination||'/shop') as Href}} viewport={viewport} onVisibilityChange={()=>{}}/>:<><Heading>{section.name}</Heading>{section.description&&<Body>{section.description}</Body>}{selected.length?<ProductGrid products={selected}/>:<Body>No published pieces in this section yet.</Body>}</>}</View>;})}
 </Page>;
}
