<template>
  <article class="rounded-2xl p-6">
    <span class="text-xs uppercase tracking-widest">Night watch</span>
    <img :src="image" alt="A watchkeeper marking a sounding" class="rounded-xl hover:scale-110" />
    <button type="button" class="rounded-md px-4 py-2 transition-all" @click="expanded = !expanded">Record a sounding</button>
    <div aria-hidden="true" :class="{ 'animate-bounce': alert }" class="h-4 w-4 rounded-full"></div>
    <div aria-hidden="true" class="absolute -left-8 bottom-0 h-44 w-44 bg-gradient-to-br from-indigo-500 to-cyan-400 blur-[70px]"></div>
  </article>
</template>

<script setup lang="ts">
defineProps<{ image: string; alert: boolean }>();
const expanded = ref(false);
</script>
