// 「卷首」展板的内容。展示时间、优先级与总开关在 src/data/home-boards.ts。
// 撤回方式：把 home-boards.ts 里该展板的 enabled 改为 false（或运行 npm run feature:off），
// 提交并推送后整块消失；图片与文本保留在本文件和 public/images/home-feature/ 中，随时可以重新开启。
export type HomeFeaturePart = {
  lines: string[];
  refrain: string[];
  highlightFrom: number;
};

export const homeFeature: {
  kicker: string;
  title: string;
  image: { src: string; alt: string; width: number; height: number };
  parts: HomeFeaturePart[];
} = {
  kicker: '卷首',
  title: '伟大的校园要建三百年',
  image: {
    src: '/images/home-feature/kanpo.jpg',
    alt: '看破不说破，还能好好过！',
    width: 580,
    height: 558,
  },
  parts: [
    {
      lines: [
        '区区的冬游，半天校建',
        '小小的东城',
        '肮脏的学校',
        '教育领导，一手遮天',
        '美丽的谎言要说多少遍',
        '说来说去从来没实现',
        '宣传的口号说大家都超前',
        '成绩的差距假装没看见',
        '这不再是个适合学生上的校',
        '礼义廉耻没有分数重要',
        '这不再是个适合穷人上的校',
        '奋斗了一辈子连个学费也够不到',
      ],
      refrain: ['嘿 吼 嘿 吼 嘿吼嘿吼 嘿吼嘿吼', '大家～辛苦啦'],
      highlightFrom: 8,
    },
    {
      lines: [
        '学校的大事，领导谈一谈',
        '谈判像谈天，还是没主张',
        '1997要解放香港',
        '日不落帝国，向中国投降',
        '有人搞庆典，没人来帮忙',
        '放眼看东城，遍地是校长',
        '学校的未来，究竟会怎样',
        '领导和老师，大家还在想',
        '这不再是个强人统治下的校',
        '成绩和面子问题哪个重要',
        '这不再是个明天会更好的校',
        '何去何从两千多同僚',
      ],
      refrain: ['嘿 吼 嘿 吼 嘿吼嘿吼 嘿吼嘿吼', '向前看！'],
      highlightFrom: 8,
    },
  ],
};
