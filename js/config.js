const SUPABASE_URL = 'https://arwwweberbnerjdxxutm.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_BbudDq25XylcsTIVm1UdcQ_Bq0rr9gt';
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const SESSION_KEY = 'samga_session_v1';
const VIEW_MODE_KEY = 'samga_view_mode_v1';
const DELETE_PIN = '2006';

const ROLE_LABELS = {
  head_admin: 'Главный Администратор',
  admin: 'Администратор',
  safety_officer: 'Сотрудник ТБ',
  viewer: 'Наблюдатель'
};

const ROLE_PRIORITY = {
  head_admin: 0,
  admin: 1,
  safety_officer: 2,
  viewer: 3
};

const VEHICLE_ACT_FILES = {
  '015YZ06': {
    install: 'templates/015YZ06/АКТ Установки 015YZ06.docx',
    defect: 'templates/015YZ06/АКТ Дефектный 015YZ06.docx'
  },
  '028YF06': {
    install: 'templates/028YF06/АКТ Установки 028YF06.docx',
    defect: 'templates/028YF06/АКТ Дефектный 028YF06.docx'
  },
  '104BCR02': {
    install: 'templates/104BCR02/АКТ Установки 104BCR02.docx',
    defect: 'templates/104BCR02/АКТ Дефектный 104BCR02.docx'
  },
  '105YX06': {
    install: 'templates/105YX06/АКТ Установки 105YX06.docx',
    defect: 'templates/105YX06/АКТ Дефектный 105YX06.docx'
  },
  '328BUE02': {
    install: 'templates/328BUE02/АКТ Установки 328BUE02.docx',
    defect: 'templates/328BUE02/АКТ Дефектный 328BUE02.docx'
  },
  '364BH06': {
    install: 'templates/364BH06/АКТ Установки 364BH06.docx',
    defect: 'templates/364BH06/АКТ Дефектный 364BH06.docx'
  },
  '380AFP01': {
    install: 'templates/380AFP01/АКТ Установки 380AFP01.docx',
    defect: 'templates/380AFP01/АКТ Дефектный 380AFP01.docx'
  },
  '389BEC13': {
    install: 'templates/389BEC13/АКТ Установки 389BEC13.docx',
    defect: 'templates/389BEC13/АКТ Дефектный 389BEC13.docx'
  },
  '396BD06': {
    install: 'templates/396BD06/АКТ Установки 396BD06.docx',
    defect: 'templates/396BD06/АКТ Дефектный 396BD06.docx'
  },
  '397BD06': {
    install: 'templates/397BD06/АКТ Установки 397BD06.docx',
    defect: 'templates/397BD06/АКТ Дефектный 397BD06.docx'
  },
  '399BD06': {
    install: 'templates/399BD06/АКТ Установки 399BD06.docx',
    defect: 'templates/399BD06/АКТ Дефектный 399BD06.docx'
  },
  '401BD06': {
    install: 'templates/401BD06/АКТ Установки 401BD06.docx',
    defect: 'templates/401BD06/АКТ Дефектный 401BD06.docx'
  },
  '618AQM06': {
    install: 'templates/618AQM06/АКТ Установки 618AQM06.docx',
    defect: 'templates/618AQM06/АКТ Дефектный 618AQM06.docx'
  },
  '645BD06': {
    install: 'templates/645BD06/АКТ Установки 645BD06.docx',
    defect: 'templates/645BD06/АКТ Дефектный 645BD06.docx'
  },
  '835BF06': {
    install: 'templates/835BF06/АКТ Установки 835BF06.docx',
    defect: 'templates/835BF06/АКТ Дефектный 835BF06.docx'
  },
  '933BMT02': {
    install: 'templates/933BMT02/АКТ Установки 933BMT02.docx',
    defect: 'templates/933BMT02/АКТ Дефектный 933BMT02.docx'
  },
  '984BCR02': {
    install: 'templates/984BCR02/АКТ Установки 984BCR02.docx',
    defect: 'templates/984BCR02/АКТ Дефектный 984BCR02.docx'
  }
};

let users = [];
let employees = [];
let vehicles = [];
let auditLogs = [];
let currentUser = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
let activeTab = 'monitoring';
let viewMode = localStorage.getItem(VIEW_MODE_KEY) === 'cards' ? 'cards' : 'table';
let selectedPhotoFile = null;
let pinModalResolver = null;
let phoneWarnResolver = null;
let realtimeChannel = null;
