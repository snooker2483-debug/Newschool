export type ZoneId = 'all' | 'central' | 'left' | 'right' | 'boundary';

export interface CampusLandmark {
  id: string;
  name: string;
  shortName: string;
  zone: Exclude<ZoneId, 'all'>;
  zoneLabel: string;
  description: string;
  position: [number, number, number];
  labelOffset: [number, number, number];
  cameraOffset: [number, number, number];
  accentColor: string;
  priorityLabel: boolean;
}

export const ZONE_META: Record<ZoneId, { label: string; shortLabel: string }> = {
  all: { label: 'ภาพรวมทั้งหมด', shortLabel: 'ทั้งหมด' },
  central: { label: 'โซนกลาง', shortLabel: 'โซนกลาง' },
  left: { label: 'โซนซ้าย (ทิศเหนือ)', shortLabel: 'โซนซ้าย' },
  right: { label: 'โซนขวา (ทิศใต้)', shortLabel: 'โซนขวา' },
  boundary: { label: 'ด้านหน้าโรงเรียน', shortLabel: 'ด้านหน้า' },
};

export const OVERVIEW_CAMERA = {
  position: [4, 56, 84] as [number, number, number],
  target: [-2, 0, -2] as [number, number, number],
};

export const CAMPUS_LANDMARKS: CampusLandmark[] = [
  // โซนกลาง (Central Zone)
  {
    id: 'flagpole',
    name: 'เสาธงชาติ และสนามหญ้า',
    shortName: 'เสาธงชาติ · สนามหญ้า',
    zone: 'central',
    zoneLabel: 'โซนกลาง',
    description:
      'ลานกิจกรรมหน้าเสาธงชาติและสนามหญ้าสีเขียวขจี ศูนย์รวมกิจกรรมหน้าเสาธงยามเช้าของนักเรียนและคณะครู',
    position: [-19, 0, 29],
    labelOffset: [0, 12.5, 0],
    cameraOffset: [-4, 14, 22],
    accentColor: '#16a34a',
    priorityLabel: true,
  },
  {
    id: 'dome',
    name: 'อาคารโดมอเนกประสงค์',
    shortName: 'โดมอเนกประสงค์',
    zone: 'central',
    zoneLabel: 'โซนกลาง',
    description:
      'โดมหลังคาโค้งขนาดใหญ่สำหรับจัดกิจกรรมกีฬา กิจกรรมรวมพล และงานประเพณีต่าง ๆ ของโรงเรียน',
    position: [-7, 0, 24],
    labelOffset: [0, 10.5, 0],
    cameraOffset: [4, 15, 25],
    accentColor: '#0284c7',
    priorityLabel: true,
  },
  {
    id: 'cafeteria',
    name: 'โรงอาหาร',
    shortName: 'โรงอาหาร',
    zone: 'central',
    zoneLabel: 'โซนกลาง',
    description:
      'โรงอาหารหลังคาสีเขียวโปร่งโล่งสบาย สำหรับบริการอาหารกลางวันและพักผ่อนของนักเรียน',
    position: [-9, 0, 3],
    labelOffset: [0, 7.5, 0],
    cameraOffset: [12, 14, 19],
    accentColor: '#059669',
    priorityLabel: true,
  },
  {
    id: 'playground',
    name: 'สนามเด็กเล่น',
    shortName: 'สนามเด็กเล่น',
    zone: 'central',
    zoneLabel: 'โซนกลาง',
    description:
      'ลานเครื่องเล่นสีสันสดใสพร้อมสไลเดอร์ ชิงช้า และพื้นที่ส่งเสริมพัฒนาการด้านร่างกาย',
    position: [-33, 0, 5],
    labelOffset: [0, 5.2, 0],
    cameraOffset: [8, 10, 14],
    accentColor: '#f59e0b',
    priorityLabel: true,
  },
  {
    id: 'ag_plot',
    name: 'แปลงเกษตร',
    shortName: 'แปลงเกษตร',
    zone: 'central',
    zoneLabel: 'โซนกลาง',
    description:
      'แปลงปลูกผักสวนครัวและพืชเกษตรอินทรีย์สำหรับฝึกทักษะอาชีพของนักเรียน ตั้งอยู่ด้านหลังโรงอาหาร',
    position: [5, 0, 1],
    labelOffset: [0, 4.8, 0],
    cameraOffset: [6, 11, 16],
    accentColor: '#16a34a',
    priorityLabel: true,
  },
  {
    id: 'rice_field',
    name: 'ที่นา',
    shortName: 'ที่นา',
    zone: 'central',
    zoneLabel: 'โซนกลาง · ฝั่งตะวันออก',
    description:
      'พื้นที่ทำนาข้าวสีเขียวขจีเป็นแนวแปลงสวยงาม บริเวณฝั่งตะวันออกของโรงเรียน',
    position: [43, 0, -18],
    labelOffset: [0, 6.2, 0],
    cameraOffset: [10, 22, 30],
    accentColor: '#65a30d',
    priorityLabel: true,
  },

  // โซนซ้าย (Left / North Zone)
  {
    id: 'building1',
    name: 'อาคารเรียนหลัก 1 (3 ชั้น)',
    shortName: 'อาคารเรียน 1 (3 ชั้น)',
    zone: 'left',
    zoneLabel: 'โซนซ้าย · ทิศเหนือ',
    description:
      'อาคารเรียนหลัก 3 ชั้นฝั่งซ้ายของโรงเรียน พร้อมห้องเรียน ห้องปฏิบัติการ และโรงจอดรถด้านหน้า',
    position: [-45, 0, 18],
    labelOffset: [0, 12.2, 0],
    cameraOffset: [22, 16, 18],
    accentColor: '#ea580c',
    priorityLabel: true,
  },
  {
    id: 'cafe',
    name: 'ร้านกาแฟ',
    shortName: 'ร้านกาแฟ',
    zone: 'left',
    zoneLabel: 'โซนซ้าย · ทิศเหนือ',
    description:
      'ร้านกาแฟฝึกอาชีพนักเรียน บรรยากาศอบอุ่นน่ารัก พร้อมมุมนั่งพักผ่อนด้านหน้าโรงเรียน',
    position: [-36, 0, 34],
    labelOffset: [0, 5.8, 0],
    cameraOffset: [6, 9, 14],
    accentColor: '#b45309',
    priorityLabel: true,
  },
  {
    id: 'infirmary',
    name: 'เรือนพยาบาล',
    shortName: 'เรือนพยาบาล',
    zone: 'left',
    zoneLabel: 'โซนซ้าย · ทิศเหนือ',
    description:
      'อาคารปฐมพยาบาลและดูแลสุขภาพนักเรียนเบื้องต้น ตั้งอยู่บริเวณโซนซ้ายด้านหน้าทางเข้า',
    position: [-50, 0, 33],
    labelOffset: [0, 6.2, 0],
    cameraOffset: [8, 10, 15],
    accentColor: '#dc2626',
    priorityLabel: true,
  },
  {
    id: 'art_music',
    name: 'อาคารศิลปะ และเรือนดนตรีไทย',
    shortName: 'อาคารศิลปะ · ดนตรีไทย',
    zone: 'left',
    zoneLabel: 'โซนซ้าย · ทิศเหนือ',
    description:
      'ศูนย์เรียนรู้ด้านศิลปกรรมและนาฏศิลป์-ดนตรีไทย ส่งเสริมความคิดสร้างสรรค์และวัฒนธรรม',
    position: [-47, 0, -2],
    labelOffset: [0, 6.8, 0],
    cameraOffset: [16, 12, 14],
    accentColor: '#2563eb',
    priorityLabel: false,
  },
  {
    id: 'temple',
    name: 'วัดโคกหม้อ (ร้าง) และลานปฏิบัติธรรม',
    shortName: 'วัดโคกหม้อ · ลานปฏิบัติธรรม',
    zone: 'left',
    zoneLabel: 'โซนซ้าย · ทิศเหนือ',
    description:
      'โบราณสถานเจดีย์เก่าแก่และลานปฏิบัติธรรมอันร่มรื่นภายในบริเวณโซนเหนือของโรงเรียน',
    position: [-30, 0, -18],
    labelOffset: [0, 8.5, 0],
    cameraOffset: [12, 12, 16],
    accentColor: '#d97706',
    priorityLabel: true,
  },
  {
    id: 'building3',
    name: 'อาคารเรียน 3',
    shortName: 'อาคารเรียน 3',
    zone: 'left',
    zoneLabel: 'โซนซ้าย · ทิศเหนือ',
    description:
      'อาคารเรียนโซนเหนือตอนใน ใช้จัดการเรียนการสอนและกิจกรรมพัฒนาผู้เรียน',
    position: [-42, 0, -26],
    labelOffset: [0, 9.2, 0],
    cameraOffset: [18, 14, 16],
    accentColor: '#ea580c',
    priorityLabel: true,
  },
  {
    id: 'dorms_north',
    name: 'กลุ่มหอพักนักเรียนโซนเหนือ',
    shortName: 'หอพักพลายชุมพล · แก้วกิริยา',
    zone: 'left',
    zoneLabel: 'โซนซ้าย · ทิศเหนือ',
    description:
      'กลุ่มหอพักนักเรียนประจำโซนเหนือ ได้แก่ หอพักพลายชุมพล ขุนไกร พลายแก้ว พลายงาม พิมพิลาไลย และแก้วกิริยา',
    position: [-25, 0, -36],
    labelOffset: [0, 7.2, 0],
    cameraOffset: [14, 18, 22],
    accentColor: '#f97316',
    priorityLabel: false,
  },

  // โซนขวา (Right / South Zone)
  {
    id: 'building2',
    name: 'อาคารเรียนหลัก 2 (3 ชั้น)',
    shortName: 'อาคารเรียน 2 (3 ชั้น)',
    zone: 'right',
    zoneLabel: 'โซนขวา · ทิศใต้',
    description:
      'อาคารเรียนหลัก 3 ชั้นโซนขวา ตั้งอยู่ด้านหลังหอประชุม เชื่อมต่อลานกิจกรรมและตึกคหกรรม',
    position: [9, 0, 12],
    labelOffset: [0, 12.2, 0],
    cameraOffset: [0, 16, 26],
    accentColor: '#ea580c',
    priorityLabel: true,
  },
  {
    id: 'auditorium',
    name: 'หอประชุม',
    shortName: 'หอประชุม',
    zone: 'right',
    zoneLabel: 'โซนขวา · ทิศใต้',
    description:
      'หอประชุมขนาดใหญ่โซนขวา ล้อมรอบด้วยสวนต้นไม้ร่มรื่น ใช้สำหรับจัดงานพิธีการและประชุมใหญ่',
    position: [12, 0, 27],
    labelOffset: [0, 10.2, 0],
    cameraOffset: [4, 15, 24],
    accentColor: '#4f46e5',
    priorityLabel: true,
  },
  {
    id: 'home_ec',
    name: 'ตึกคหกรรม',
    shortName: 'ตึกคหกรรม',
    zone: 'right',
    zoneLabel: 'โซนขวา · ทิศใต้',
    description:
      'อาคารฝึกทักษะอาชีพด้านคหกรรมศาสตร์ การประกอบอาหาร งานฝีมือ และงานประดิษฐ์',
    position: [26, 0, 20],
    labelOffset: [0, 7.5, 0],
    cameraOffset: [8, 12, 18],
    accentColor: '#0d9488',
    priorityLabel: true,
  },
  {
    id: 'guest_water',
    name: 'บ้านพักรับรอง และโรงผลิตน้ำ',
    shortName: 'บ้านพักรับรอง · โรงผลิตน้ำ',
    zone: 'right',
    zoneLabel: 'โซนขวา · ทิศใต้',
    description:
      'บ้านพักรับรอง 1-2 และโรงผลิตน้ำดื่มสะอาดเพื่อใช้ภายในโรงเรียน',
    position: [44, 0, 30],
    labelOffset: [0, 6.2, 0],
    cameraOffset: [6, 12, 18],
    accentColor: '#dc2626',
    priorityLabel: false,
  },
  {
    id: 'dorms_south',
    name: 'แฟลตครู และหอพักพลายจิน-พลายยง',
    shortName: 'แฟลตครู · หอพักพลายจิน-ยง',
    zone: 'right',
    zoneLabel: 'โซนขวา · ทิศใต้',
    description:
      'อาคารที่พักครูและหอพักนักเรียนโซนใต้ หลังคาสีฟ้าสดใสเรียงรายริมถนนด้านหน้า',
    position: [66, 0, 32],
    labelOffset: [0, 6.5, 0],
    cameraOffset: [6, 14, 24],
    accentColor: '#2563eb',
    priorityLabel: true,
  },

  // ขอบเขตทั้ง 4 ทิศ (Boundaries)
  {
    id: 'west_gate',
    name: 'ประตูทางเข้า และป้ายชื่อโรงเรียน (ทิศตะวันตก)',
    shortName: 'ประตูทางเข้า · ถนนกรมทางหลวง',
    zone: 'boundary',
    zoneLabel: 'ทิศตะวันตก',
    description:
      'ด้านหน้าโรงเรียนติดถนนของกรมทางหลวง มีซุ้มประตูทางเข้าและป้ายชื่อ "โรงเรียนสุพรรณบุรีปัญญานุกูล จังหวัดสุพรรณบุรี"',
    position: [-25, 0, 39],
    labelOffset: [0, 8.2, 0],
    cameraOffset: [0, 10, 20],
    accentColor: '#0369a1',
    priorityLabel: true,
  },
];
