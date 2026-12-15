// Portuguese and Spanish copy for the static home page (home/template.html).
//
// The template is written in English. Each key below is the exact English text
// of one text node, or of one alt / aria-label / placeholder attribute, and the
// value is its translation. scripts/build-home.mjs fails the build if a key is
// no longer found in the template, so a copy edit there cannot ship a page that
// is half translated.
//
// Text that is the same in every language is left out on purpose: people's
// names, company names, domains, the six stage names (Research, Partner, Build,
// Traction, Revenue, Compound), LegalTech, InsurTech, "3-4", and two job titles.
//
// Where the previous home page already had this sentence in Portuguese and
// Spanish, the wording here is the same.

export const STRINGS = {
  pt: {
    // Navigation
    'Main': 'Principal',
    'Companies': 'Empresas',
    'How we build': 'Como construímos',
    'People': 'Pessoas',
    'Library': 'Biblioteca',
    'Investors': 'Investidores',
    'Build with Avante': 'Construa com a Avante',

    // Hero
    'You know the industry.': 'Você conhece o setor.',
    'We co-found the company.': 'Nós cofundamos a empresa.',
    'Avante Ventures is a venture builder building AI-native companies in Brazil and Latin America.':
      'A Avante Ventures é um venture builder que constrói empresas AI-native no Brasil e na América Latina.',
    'See the companies': 'Conheça as empresas',
    'Built with Avante': 'Construído com a Avante',
    'with AXA': 'com a AXA',
    'Scroll': 'Role',
    'The Ponte Estaiada in São Paulo at golden hour': 'A Ponte Estaiada em São Paulo ao entardecer',

    // Model
    'The conviction of a founder.': 'A convicção de um fundador.',
    'The discipline of an operating partner.': 'A disciplina de um sócio operacional.',
    'We build AI-native companies around complex Brazilian markets. Domain expertise, product, engineering and first capital come together from the start.':
      'Construímos empresas AI-native para mercados complexos do Brasil. Conhecimento setorial, produto, engenharia e primeiro capital se encontram desde o início.',
    'You bring': 'Você traz',
    '10+ years inside a Brazilian industry, and a problem you know from the inside.':
      'Mais de 10 anos em um setor brasileiro e um problema que você conhece por dentro.',
    'We bring': 'Nós trazemos',
    'Product, engineering, a Silicon Valley playbook and first capital. We build the business alongside you, with shared ownership.':
      'Produto, engenharia, um playbook do Vale do Silício e o primeiro capital. Construímos o negócio ao seu lado, com participação societária compartilhada.',

    // Companies
    'Built with Avante.': 'Construído com a Avante.',
    'Three ventures. Two are live. CRIA is in pre-launch, with an open waitlist.':
      'Três ventures. Duas estão em operação. A CRIA está em pré-lançamento, com lista de espera aberta.',
    'AI-native judicial asset platform for the Brazilian judicial-debt market.':
      'Plataforma AI-native de ativos judiciais para o mercado brasileiro de dívida judicial.',
    'Sector': 'Setor',
    'Live': 'Em operação',
    'Async insurance pricing and risk-scoring API.': 'API assíncrona de precificação de seguros e pontuação de risco.',
    'AI marketing platform for professionals in Brazil who run their own practice.':
      'Plataforma de marketing com IA para profissionais no Brasil que cuidam do próprio consultório ou escritório.',
    'An AI team builds the brand and the website, produces posts and videos, and publishes them.':
      'Uma equipe de IA cria a marca e o site, produz posts e vídeos e publica tudo.',
    'AI marketing': 'Marketing com IA',
    'Pre-launch, waitlist open': 'Pré-lançamento, lista de espera aberta',
    'The Alphajuri website': 'O site da Alphajuri',
    'The WIR website': 'O site da WIR',
    'The CRIA waitlist page': 'A página da lista de espera da CRIA',

    // Terms
    'Built for depth.': 'Foco para ir a fundo.',
    'Ventures per year': 'Ventures por ano',
    'A deliberately focused annual cohort. Each company gets the attention of operating partners and a shared product and engineering team.':
      'Uma seleção anual deliberadamente concentrada. Cada empresa recebe a atenção de sócios operacionais e de um time compartilhado de produto e engenharia.',
    'Up to $': 'Até US$',
    'Avante capital per venture': 'Capital da Avante por venture',
    'Capital moves in tranches tied to product, pilot and revenue milestones. Avante participates as a co-founder, with aligned economics.':
      'O capital avança em parcelas vinculadas a marcos de produto, piloto e receita. A Avante participa como cofundadora, com interesses econômicos alinhados.',
    'First revenue': 'Primeira receita',
    'Hands-on through the milestone': 'Atuação direta até esse marco',
    'Operating partners stay engaged through the first revenue milestone, then transition to board-level oversight.':
      'Os sócios operacionais atuam até o primeiro marco de receita. Depois, passam à supervisão no conselho.',

    // Six stages
    'A company takes shape in six stages.': 'Uma empresa toma forma em seis etapas.',
    'Each stage has work to do and a question to answer.': 'Cada etapa tem trabalho a fazer e uma pergunta a responder.',
    'The question': 'A pergunta',
    'Understand the market from the inside.': 'Entender o mercado por dentro.',
    'Map the workflow with the people doing the work. Examine the buyer, the cost of the problem, existing alternatives and the constraints of operating in Brazil.':
      'Mapeamos o fluxo com quem faz o trabalho. Examinamos o comprador, o custo do problema, as alternativas existentes e as condições de operar no Brasil.',
    'Is there a specific problem, an identifiable buyer and a credible reason to build?':
      'Existe um problema específico, um comprador identificável e uma razão concreta para construir?',
    'Form the founding partnership.': 'Formar a sociedade fundadora.',
    'Bring domain operators together with Avante’s product, engineering and capital experience. Agree on roles, ownership and the operating priorities before building.':
      'Reunimos operadores do setor e a experiência da Avante em produto, engenharia e capital. Alinhamos papéis, participação e prioridades antes de construir.',
    'Do the founding team, incentives and market knowledge fit the company we want to create?':
      'O time fundador, os incentivos e o conhecimento do mercado estão alinhados com a empresa que queremos criar?',
    'Build around a real workflow.': 'Construir para um fluxo real.',
    'Design and engineer the first product with users close to the process. Test how AI changes the work, with attention to data quality, integrations and operational reliability.':
      'Desenhamos e desenvolvemos o primeiro produto próximos dos usuários. Testamos como a IA transforma o trabalho, com atenção à qualidade dos dados, integrações e confiabilidade.',
    'Does the product solve the core problem well enough for a customer to use it?':
      'O produto resolve o problema central bem o suficiente para um cliente utilizá-lo?',
    'Turn usage into a route to market.': 'Transformar uso em acesso ao mercado.',
    'Work with early customers to refine positioning, onboarding and distribution. Use product adoption and commercial conversations to understand where demand is strongest.':
      'Trabalhamos com os primeiros clientes para refinar posicionamento, integração e distribuição. A adoção do produto e as conversas comerciais mostram onde a demanda é mais forte.',
    'Can we reach the right buyer and see a credible path from use to a paid relationship?':
      'Conseguimos alcançar o comprador certo e enxergar um caminho do uso para uma relação paga?',
    'Connect the product to a business.': 'Conectar o produto ao negócio.',
    'Validate the first revenue milestone. Review pricing, delivery costs and the work required to serve a customer. Give the company a clear commercial and operating rhythm.':
      'Validamos o primeiro marco de receita. Revisamos preço, custos de entrega e o trabalho de atender o cliente. Estabelecemos um ritmo comercial e operacional claro.',
    'Will a customer pay for the value, and can the company deliver it with operating discipline?':
      'O cliente paga pelo valor e a empresa consegue entregá-lo com disciplina operacional?',
    'Build the capacity to keep growing.': 'Criar capacidade para continuar crescendo.',
    'Transition operating partners toward board-level oversight. Strengthen the company’s team and systems, while carrying reusable methods and experience into future ventures.':
      'Os sócios operacionais passam à supervisão no conselho. Fortalecemos o time e os sistemas da empresa e levamos métodos e experiência reutilizáveis às próximas ventures.',
    'Can the team own the next stage, with clear accountability and the right oversight?':
      'O time consegue assumir a próxima etapa, com responsabilidades claras e a supervisão adequada?',

    // People
    'A drone flight over São Paulo': 'Um voo de drone sobre São Paulo',
    'Silicon Valley perspective.': 'Perspectiva do Vale do Silício.',
    'Brazilian execution.': 'Execução brasileira.',
    'Co-Founder and Partner': 'Cofundadora e Sócia',
    'CFO at Innova Capital and Unbox Capital. $500M+ under management.': 'CFO na Innova Capital e Unbox Capital. US$500M+ sob gestão.',
    'Strategic Partner': 'Sócio Estratégico',
    'Founder of Bamboo DCM. R$850M+ transacted on the platform. Partner at Innova Capital.':
      'Fundador da Bamboo DCM. R$850M+ transacionados na plataforma. Sócio da Innova Capital.',
    'Partner and Co-Founder': 'Sócia e Cofundadora',
    'Founder of inDinero (YC). Co-founder of Mahway.': 'Fundadora da inDinero (YC). Cofundadora da Mahway.',
    'Co-founder of Mahway and inDinero. Former VP at 500 Global.': 'Cofundadora da Mahway e da inDinero. Ex-VP na 500 Global.',
    'The operator behind Alphajuri and WIR. 8+ years building across LATAM and the USA.':
      'O operador por trás da Alphajuri e da WIR. Mais de 8 anos construindo entre a LATAM e os EUA.',
    'Scaled businesses from R$0 to R$200M ARR in four years.': 'Escalou negócios de R$0 a R$200M de ARR em quatro anos.',

    // Library
    'We build.': 'Construímos.',
    'We write it down.': 'E compartilhamos.',
    'More than 100 articles in English, Portuguese and Spanish.': 'Mais de 100 artigos em inglês, português e espanhol.',
    "Why Brazil's Service Economy is Ripe for Disruption": 'Por Que a Economia de Serviços do Brasil Está Pronta para Disrupção',
    "The Operator's Guide to AI Automation": 'O Guia do Operador para Automação com IA',
    'Brazil AI Market Report 2026': 'Relatório do Mercado de IA no Brasil 2026',
    'Open the Library': 'Entre na Biblioteca',

    // Closing form
    'São Paulo at night': 'São Paulo à noite',
    'You do not need': 'Você não precisa',
    'a deck.': 'de um deck.',
    'Tell us the industry you know and the problem you would fix.': 'Conte qual setor você conhece e qual problema você resolveria.',
    'Your name': 'Seu nome',
    'Email': 'E-mail',
    'The industry you know': 'O setor que você conhece',
    'For example, freight brokerage': 'Por exemplo, corretagem de fretes',
    'Your email app opens with the message ready to send.': 'Seu aplicativo de e-mail abre com a mensagem pronta para enviar.',
    'Investing? Read the investor page': 'Investe? Leia a página para investidores',
    'Representing a company? Contact us': 'Representa uma empresa? Fale conosco',

    // Footer
    'São Paulo and Silicon Valley': 'São Paulo e Vale do Silício',
    'Firm': 'Avante',
    'Principles': 'Princípios',
    'Read': 'Leitura',
    'Avante Intelligence newsletter': 'Newsletter Avante Intelligence',
    'Work with us': 'Construa conosco',
    'Contact': 'Contato',
    'Avante Ventures (USA) is the owner of AD ASTRA ADVISORY LTDA (Brazil). Legal advisors: Lefosse (Brazil) and Foley (USA).':
      'A Avante Ventures (EUA) é proprietária da AD ASTRA ADVISORY LTDA (Brasil). Assessores jurídicos: Lefosse (Brasil) e Foley (EUA).',
  },

  es: {
    // Navigation
    'Main': 'Principal',
    'Companies': 'Empresas',
    'How we build': 'Cómo construimos',
    'People': 'Personas',
    'Library': 'Biblioteca',
    'Investors': 'Inversionistas',
    'Build with Avante': 'Construye con Avante',

    // Hero
    'You know the industry.': 'Tú conoces el sector.',
    'We co-found the company.': 'Cofundamos la empresa.',
    'Avante Ventures is a venture builder building AI-native companies in Brazil and Latin America.':
      'Avante Ventures es un venture builder que construye empresas AI-native en Brasil y Latinoamérica.',
    'See the companies': 'Conoce las empresas',
    'Built with Avante': 'Construido con Avante',
    'with AXA': 'con AXA',
    'Scroll': 'Desplázate',
    'The Ponte Estaiada in São Paulo at golden hour': 'El Ponte Estaiada en São Paulo al atardecer',

    // Model
    'The conviction of a founder.': 'La convicción de un fundador.',
    'The discipline of an operating partner.': 'La disciplina de un socio operativo.',
    'We build AI-native companies around complex Brazilian markets. Domain expertise, product, engineering and first capital come together from the start.':
      'Construimos empresas AI-native para mercados complejos de Brasil. Experiencia sectorial, producto, ingeniería y primer capital se reúnen desde el inicio.',
    'You bring': 'Tú aportas',
    '10+ years inside a Brazilian industry, and a problem you know from the inside.':
      'Más de 10 años en una industria brasileña y un problema que conoces desde dentro.',
    'We bring': 'Nosotros aportamos',
    'Product, engineering, a Silicon Valley playbook and first capital. We build the business alongside you, with shared ownership.':
      'Producto, ingeniería, un playbook de Silicon Valley y el primer capital. Construimos el negocio a tu lado, con participación compartida.',

    // Companies
    'Built with Avante.': 'Construido con Avante.',
    'Three ventures. Two are live. CRIA is in pre-launch, with an open waitlist.':
      'Tres ventures. Dos están en operación. CRIA está en prelanzamiento, con lista de espera abierta.',
    'AI-native judicial asset platform for the Brazilian judicial-debt market.':
      'Plataforma AI-native de activos judiciales para el mercado brasileño de deuda judicial.',
    'Status': 'Estado',
    'Live': 'En operación',
    'Async insurance pricing and risk-scoring API.': 'API asíncrona de tarificación de seguros y scoring de riesgo.',
    'AI marketing platform for professionals in Brazil who run their own practice.':
      'Plataforma de marketing con IA para profesionales en Brasil que llevan su propio consultorio o despacho.',
    'An AI team builds the brand and the website, produces posts and videos, and publishes them.':
      'Un equipo de IA crea la marca y el sitio, produce publicaciones y videos, y los publica.',
    'AI marketing': 'Marketing con IA',
    'Pre-launch, waitlist open': 'Prelanzamiento, lista de espera abierta',
    'The Alphajuri website': 'El sitio de Alphajuri',
    'The WIR website': 'El sitio de WIR',
    'The CRIA waitlist page': 'La página de la lista de espera de CRIA',

    // Terms
    'Built for depth.': 'Foco para construir a fondo.',
    'Ventures per year': 'Ventures al año',
    'A deliberately focused annual cohort. Each company gets the attention of operating partners and a shared product and engineering team.':
      'Una selección anual deliberadamente concentrada. Cada empresa recibe la atención de socios operativos y de un equipo compartido de producto e ingeniería.',
    'Up to $': 'Hasta USD',
    'Avante capital per venture': 'Capital de Avante por venture',
    'Capital moves in tranches tied to product, pilot and revenue milestones. Avante participates as a co-founder, with aligned economics.':
      'El capital avanza por tramos ligados a hitos de producto, piloto e ingresos. Avante participa como cofundador, con intereses económicos alineados.',
    'First revenue': 'Primeros ingresos',
    'Hands-on through the milestone': 'Trabajo directo hasta ese hito',
    'Operating partners stay engaged through the first revenue milestone, then transition to board-level oversight.':
      'Los socios operativos siguen involucrados hasta el primer hito de ingresos. Después pasan a la supervisión desde la junta.',

    // Six stages
    'A company takes shape in six stages.': 'Una empresa toma forma en seis etapas.',
    'Each stage has work to do and a question to answer.': 'Cada etapa tiene trabajo por hacer y una pregunta por responder.',
    'The question': 'La pregunta',
    'Understand the market from the inside.': 'Entender el mercado desde dentro.',
    'Map the workflow with the people doing the work. Examine the buyer, the cost of the problem, existing alternatives and the constraints of operating in Brazil.':
      'Mapeamos el proceso con las personas que hacen el trabajo. Estudiamos al comprador, el costo del problema, las alternativas y las condiciones de operar en Brasil.',
    'Is there a specific problem, an identifiable buyer and a credible reason to build?':
      '¿Hay un problema específico, un comprador identificable y una razón concreta para construir?',
    'Form the founding partnership.': 'Formar la sociedad fundadora.',
    'Bring domain operators together with Avante’s product, engineering and capital experience. Agree on roles, ownership and the operating priorities before building.':
      'Reunimos a operadores del sector con la experiencia de Avante en producto, ingeniería y capital. Acordamos roles, participación y prioridades antes de construir.',
    'Do the founding team, incentives and market knowledge fit the company we want to create?':
      '¿El equipo fundador, los incentivos y el conocimiento del mercado encajan con la empresa que queremos crear?',
    'Build around a real workflow.': 'Construir para un proceso real.',
    'Design and engineer the first product with users close to the process. Test how AI changes the work, with attention to data quality, integrations and operational reliability.':
      'Diseñamos y desarrollamos el primer producto cerca de los usuarios. Probamos cómo la IA cambia el trabajo, atendiendo la calidad de los datos, las integraciones y la fiabilidad.',
    'Does the product solve the core problem well enough for a customer to use it?':
      '¿El producto resuelve el problema central lo suficientemente bien para que un cliente lo use?',
    'Turn usage into a route to market.': 'Convertir el uso en acceso al mercado.',
    'Work with early customers to refine positioning, onboarding and distribution. Use product adoption and commercial conversations to understand where demand is strongest.':
      'Trabajamos con los primeros clientes para afinar posicionamiento, incorporación y distribución. La adopción y las conversaciones comerciales muestran dónde está la demanda.',
    'Can we reach the right buyer and see a credible path from use to a paid relationship?':
      '¿Podemos llegar al comprador correcto y ver un camino del uso a una relación comercial pagada?',
    'Connect the product to a business.': 'Conectar el producto con un negocio.',
    'Validate the first revenue milestone. Review pricing, delivery costs and the work required to serve a customer. Give the company a clear commercial and operating rhythm.':
      'Validamos el primer hito de ingresos. Revisamos precios, costos de entrega y el trabajo de atender al cliente. Establecemos un ritmo comercial y operativo claro.',
    'Will a customer pay for the value, and can the company deliver it with operating discipline?':
      '¿El cliente paga por el valor y la empresa puede entregarlo con disciplina operativa?',
    'Build the capacity to keep growing.': 'Crear capacidad para seguir creciendo.',
    'Transition operating partners toward board-level oversight. Strengthen the company’s team and systems, while carrying reusable methods and experience into future ventures.':
      'Los socios operativos pasan a la supervisión desde la junta. Fortalecemos el equipo y los sistemas, y llevamos métodos y experiencia reutilizables a las siguientes ventures.',
    'Can the team own the next stage, with clear accountability and the right oversight?':
      '¿Puede el equipo asumir la siguiente etapa con responsabilidades claras y la supervisión adecuada?',

    // People
    'A drone flight over São Paulo': 'Un vuelo de dron sobre São Paulo',
    'Silicon Valley perspective.': 'Perspectiva de Silicon Valley.',
    'Brazilian execution.': 'Ejecución brasileña.',
    'Co-Founder and Partner': 'Cofundadora y Socia',
    'CFO at Innova Capital and Unbox Capital. $500M+ under management.': 'CFO en Innova Capital y Unbox Capital. US$500M+ bajo gestión.',
    'Strategic Partner': 'Socio Estratégico',
    'Founder of Bamboo DCM. R$850M+ transacted on the platform. Partner at Innova Capital.':
      'Fundador de Bamboo DCM. R$850M+ transaccionados en la plataforma. Socio de Innova Capital.',
    'Partner and Co-Founder': 'Socia y Cofundadora',
    'Founder of inDinero (YC). Co-founder of Mahway.': 'Fundadora de inDinero (YC). Cofundadora de Mahway.',
    'Co-founder of Mahway and inDinero. Former VP at 500 Global.': 'Cofundadora de Mahway e inDinero. Ex-VP en 500 Global.',
    'The operator behind Alphajuri and WIR. 8+ years building across LATAM and the USA.':
      'El operador detrás de Alphajuri y WIR. Más de 8 años construyendo entre LATAM y EE. UU.',
    'Scaled businesses from R$0 to R$200M ARR in four years.': 'Escaló negocios de R$0 a R$200M de ARR en cuatro años.',

    // Library
    'We build.': 'Construimos.',
    'We write it down.': 'Lo compartimos.',
    'More than 100 articles in English, Portuguese and Spanish.': 'Más de 100 artículos en inglés, portugués y español.',
    "Why Brazil's Service Economy is Ripe for Disruption": 'Por Qué la Economía de Servicios de Brasil Está Lista para Disrupción',
    "The Operator's Guide to AI Automation": 'La Guía del Operador para Automatización con IA',
    'Brazil AI Market Report 2026': 'Reporte del Mercado de IA en Brasil 2026',
    'Open the Library': 'Entra a la Biblioteca',

    // Closing form
    'São Paulo at night': 'São Paulo de noche',
    'You do not need': 'No necesitas',
    'a deck.': 'un deck.',
    'Tell us the industry you know and the problem you would fix.': 'Cuéntanos qué industria conoces y qué problema resolverías.',
    'Your name': 'Tu nombre',
    'Email': 'Correo',
    'The industry you know': 'La industria que conoces',
    'For example, freight brokerage': 'Por ejemplo, corretaje de carga',
    'Your email app opens with the message ready to send.': 'Tu aplicación de correo se abre con el mensaje listo para enviar.',
    'Investing? Read the investor page': '¿Inviertes? Lee la página para inversionistas',
    'Representing a company? Contact us': '¿Representas a una empresa? Contáctanos',

    // Footer
    'São Paulo and Silicon Valley': 'São Paulo y Silicon Valley',
    'Firm': 'Avante',
    'Principles': 'Principios',
    'Read': 'Lectura',
    'Avante Intelligence newsletter': 'Newsletter Avante Intelligence',
    'Work with us': 'Construye con nosotros',
    'Contact': 'Contacto',
    'Avante Ventures (USA) is the owner of AD ASTRA ADVISORY LTDA (Brazil). Legal advisors: Lefosse (Brazil) and Foley (USA).':
      'Avante Ventures (EE. UU.) es propietaria de AD ASTRA ADVISORY LTDA (Brasil). Asesores legales: Lefosse (Brasil) y Foley (EE. UU.).',
  },
}
